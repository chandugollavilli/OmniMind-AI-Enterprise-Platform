import { Request, Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import { prisma } from '../services/db.service';
import { generateAccessToken, generateRefreshToken, verifyRefreshToken } from '../utils/tokens';
import { AuditService } from '../services/audit.service';
import { logger } from '../utils/logger';

export class AuthController {
  static async register(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { email, password, firstName, lastName } = req.body;

      const existingUser = await prisma.user.findUnique({ where: { email } });
      if (existingUser) {
        res.status(409).json({ status: 'error', message: 'Email address already registered' });
        return;
      }

      const passwordHash = await bcrypt.hash(password, 12);

      // Create user and a default workspace in a transaction
      const result = await prisma.$transaction(async (tx) => {
        const user = await tx.user.create({
          data: {
            email,
            passwordHash,
            firstName,
            lastName,
          },
        });

        const workspace = await tx.workspace.create({
          data: {
            name: `${firstName}'s Workspace`,
          },
        });

        await tx.workspaceMember.create({
          data: {
            workspaceId: workspace.id,
            userId: user.id,
            role: 'ADMIN',
          },
        });

        // Create a default project
        const project = await tx.project.create({
          data: {
            name: 'General Project',
            workspaceId: workspace.id,
          },
        });

        return { user, workspace, project };
      });

      await AuditService.log({
        userId: result.user.id,
        action: 'USER_REGISTERED',
        details: { email, workspaceId: result.workspace.id },
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
      });

      res.status(201).json({
        status: 'success',
        message: 'Registration successful',
        data: {
          user: {
            id: result.user.id,
            email: result.user.email,
            firstName: result.user.firstName,
            lastName: result.user.lastName,
            role: result.user.role,
          },
          workspace: result.workspace,
          project: result.project,
        },
      });
    } catch (error) {
      logger.error('Registration controller error:', error);
      next(error);
    }
  }

  static async login(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { email, password } = req.body;

      const user = await prisma.user.findUnique({
        where: { email },
        include: {
          memberships: {
            include: { workspace: true },
          },
        },
      });

      if (!user || !user.passwordHash) {
        res.status(401).json({ status: 'error', message: 'Invalid email or password' });
        return;
      }

      const passwordMatch = await bcrypt.compare(password, user.passwordHash);
      if (!passwordMatch) {
        res.status(401).json({ status: 'error', message: 'Invalid email or password' });
        return;
      }

      const payload = { userId: user.id, email: user.email, role: user.role };
      const accessToken = generateAccessToken(payload);
      const refreshToken = generateRefreshToken(payload);

      // Create session
      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + 7); // 7 days

      await prisma.session.create({
        data: {
          userId: user.id,
          refreshToken,
          ipAddress: req.ip,
          userAgent: req.headers['user-agent'],
          expiresAt,
        },
      });

      await AuditService.log({
        userId: user.id,
        action: 'USER_LOGIN_SUCCESS',
        details: { email },
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
      });

      res.status(200).json({
        status: 'success',
        message: 'Login successful',
        data: {
          accessToken,
          refreshToken,
          user: {
            id: user.id,
            email: user.email,
            firstName: user.firstName,
            lastName: user.lastName,
            role: user.role,
            workspaces: user.memberships.map((m) => m.workspace),
          },
        },
      });
    } catch (error) {
      logger.error('Login controller error:', error);
      next(error);
    }
  }

  static async refresh(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { refreshToken } = req.body;

      if (!refreshToken) {
        res.status(400).json({ status: 'error', message: 'Refresh token is required' });
        return;
      }

      const decoded = verifyRefreshToken(refreshToken);

      // Check if session exists in DB
      const session = await prisma.session.findUnique({
        where: { refreshToken },
        include: { user: true },
      });

      if (!session || session.expiresAt < new Date()) {
        res.status(401).json({ status: 'error', message: 'Session expired or invalid refresh token' });
        return;
      }

      const payload = { userId: session.user.id, email: session.user.email, role: session.user.role };
      const newAccessToken = generateAccessToken(payload);
      const newRefreshToken = generateRefreshToken(payload);

      // Rotate session token
      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + 7);

      await prisma.$transaction([
        prisma.session.delete({ where: { id: session.id } }),
        prisma.session.create({
          data: {
            userId: session.user.id,
            refreshToken: newRefreshToken,
            ipAddress: req.ip,
            userAgent: req.headers['user-agent'],
            expiresAt,
          },
        }),
      ]);

      res.status(200).json({
        status: 'success',
        message: 'Token refreshed successfully',
        data: {
          accessToken: newAccessToken,
          refreshToken: newRefreshToken,
        },
      });
    } catch (error) {
      res.status(401).json({ status: 'error', message: 'Invalid refresh token signature' });
    }
  }

  static async logout(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { refreshToken } = req.body;

      if (refreshToken) {
        // Delete session from DB
        await prisma.session.deleteMany({
          where: { refreshToken },
        });
      }

      res.status(200).json({ status: 'success', message: 'Logout successful' });
    } catch (error) {
      next(error);
    }
  }

  static async getProfile(req: Request & { user?: any }, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        res.status(401).json({ status: 'error', message: 'Not authenticated' });
        return;
      }

      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          email: true,
          firstName: true,
          lastName: true,
          role: true,
          avatarUrl: true,
          createdAt: true,
          memberships: {
            include: {
              workspace: {
                include: {
                  projects: true,
                },
              },
            },
          },
        },
      });

      if (!user) {
        res.status(404).json({ status: 'error', message: 'User not found' });
        return;
      }

      res.status(200).json({
        status: 'success',
        data: {
          user: {
            id: user.id,
            email: user.email,
            firstName: user.firstName,
            lastName: user.lastName,
            role: user.role,
            avatarUrl: user.avatarUrl,
            createdAt: user.createdAt,
            workspaces: user.memberships.map((m) => ({
              id: m.workspace.id,
              name: m.workspace.name,
              role: m.role,
              projects: m.workspace.projects,
            })),
          },
        },
      });
    } catch (error) {
      next(error);
    }
  }
}
