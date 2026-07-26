import fs from 'fs';
import path from 'path';
import { logger } from '../../utils/logger';

export class DiskStorage {
  private static uploadDir = path.join(__dirname, '../../../../uploads');

  static init() {
    if (!fs.existsSync(this.uploadDir)) {
      fs.mkdirSync(this.uploadDir, { recursive: true });
      logger.info(`Initialized local uploads directory at ${this.uploadDir}`);
    }
  }

  static async saveFile(fileName: string, buffer: Buffer): Promise<string> {
    this.init();
    
    const uniqueName = `${Date.now()}-${fileName}`;
    const filePath = path.join(this.uploadDir, uniqueName);
    
    await fs.promises.writeFile(filePath, buffer);
    logger.info(`Saved file locally at ${filePath}`);
    
    return filePath;
  }

  static async getFile(filePath: string): Promise<Buffer> {
    return await fs.promises.readFile(filePath);
  }

  static async deleteFile(filePath: string): Promise<void> {
    try {
      if (fs.existsSync(filePath)) {
        await fs.promises.unlink(filePath);
        logger.info(`Deleted file locally at ${filePath}`);
      }
    } catch (error) {
      logger.error(`Failed to delete local file ${filePath}:`, error);
    }
  }
}
