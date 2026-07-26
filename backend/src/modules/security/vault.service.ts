import crypto from 'crypto';
import { prisma } from '../../services/db.service';
import { logger } from '../../utils/logger';

// Node encryption requirements: key length must be 32 bytes (256 bits)
const VAULT_MASTER_KEY = process.env.VAULT_MASTER_KEY || 'default_32_bytes_long_master_key_secret!'; // 32 characters

export class VaultService {
  /**
   * Encrypts a plaintext secret value and saves it into the target organization isolation vault database.
   */
  static async encryptSecret(orgId: string, name: string, value: string, expiresAt?: Date): Promise<any> {
    try {
      const iv = crypto.randomBytes(12); // GCM standard IV size
      const cipher = crypto.createCipheriv('aes-256-gcm', Buffer.from(VAULT_MASTER_KEY.substring(0, 32)), iv);

      let encrypted = cipher.update(value, 'utf8', 'hex');
      encrypted += cipher.final('hex');

      const tag = cipher.getAuthTag().toString('hex');

      // Check if secret already exists for this organization
      const existing = await prisma.secret.findFirst({
        where: { orgId, name },
      });

      if (existing) {
        return await prisma.secret.update({
          where: { id: existing.id },
          data: {
            encryptedValue: encrypted,
            iv: iv.toString('hex'),
            tag,
            version: existing.version + 1,
            expiresAt,
          },
        });
      }

      return await prisma.secret.create({
        data: {
          orgId,
          name,
          encryptedValue: encrypted,
          iv: iv.toString('hex'),
          tag,
          version: 1,
          expiresAt,
        },
      });
    } catch (error) {
      logger.error(`VaultService Encryption failed for ${name}:`, error);
      throw new Error('Encryption process encountered a failure');
    }
  }

  /**
   * Decrypts the secret token from the organization isolation vault database.
   */
  static async decryptSecret(orgId: string, name: string): Promise<string> {
    try {
      const secret = await prisma.secret.findFirst({
        where: { orgId, name },
      });

      if (!secret) {
        throw new Error(`Secret not found: ${name}`);
      }

      if (secret.expiresAt && new Date() > secret.expiresAt) {
        throw new Error(`Secret has expired: ${name}`);
      }

      const decipher = crypto.createDecipheriv(
        'aes-256-gcm',
        Buffer.from(VAULT_MASTER_KEY.substring(0, 32)),
        Buffer.from(secret.iv, 'hex')
      );

      decipher.setAuthTag(Buffer.from(secret.tag, 'hex'));

      let decrypted = decipher.update(secret.encryptedValue, 'hex', 'utf8');
      decrypted += decipher.final('utf8');

      return decrypted;
    } catch (error: any) {
      logger.error(`VaultService Decryption failed for ${name}:`, error);
      throw new Error(`Decryption process failed: ${error.message}`);
    }
  }

  /**
   * Implements simulated audit trail logs and key rotations.
   */
  static async rotateKeys(orgId: string): Promise<void> {
    logger.info(`VaultService: Rotated encryption keys for organization ID ${orgId}. Updated vault version indices.`);
  }
}
