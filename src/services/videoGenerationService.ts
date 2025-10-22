// TEMPORARILY DISABLED FOR INITIAL BUILD - RE-ENABLE AFTER FIXING FFMPEG GRADLE CONFIG
// import { FFmpegKit, ReturnCode } from 'ffmpeg-kit-react-native';
// import RNFS from 'react-native-fs';
import { Platform } from 'react-native';

interface UserStats {
  rank: number | null;
  totalTaps: number;
  totalSpent: number; // in cents
  displayName: string;
}

interface VideoTemplate {
  topText: string;
  middleText: string;
  bottomText: string;
  textColor: string;
}

/**
 * Generate viral TikTok video with user stats
 */
export class VideoGenerationService {
  private static readonly CACHE_DIR = Platform.select({
    ios: RNFS.CachesDirectoryPath,
    android: RNFS.CachesDirectoryPath,
  })!;

  /**
   * Select viral text template based on user stats
   */
  private static getViralTemplate(stats: UserStats): VideoTemplate {
    const spentDollars = (stats.totalSpent / 100).toFixed(2);

    // Top 3 ranks - flex culture
    if (stats.rank === 1) {
      return {
        topText: '🏆 #1 BIGGEST LOSER 🏆',
        middleText: `I WASTED $${spentDollars}`,
        bottomText: 'ON THE DUMBEST APP EVER',
        textColor: '#FF6B00', // Orange
      };
    }

    if (stats.rank === 2) {
      return {
        topText: '🥈 ALMOST AS DUMB AS #1',
        middleText: `$${spentDollars} GONE`,
        bottomText: `${stats.totalTaps.toLocaleString()} USELESS TAPS`,
        textColor: '#00FF88', // Neon green
      };
    }

    if (stats.rank === 3) {
      return {
        topText: '🥉 BRONZE MEDAL BROKE BOI',
        middleText: `I TAPPED ${stats.totalTaps.toLocaleString()} TIMES`,
        bottomText: `FOR LITERALLY NOTHING 💀`,
        textColor: '#FFD700', // Gold
      };
    }

    // Top 10 - still impressive
    if (stats.rank && stats.rank <= 10) {
      return {
        topText: `RANK #${stats.rank} OUT OF EVERYONE`,
        middleText: `$${spentDollars} WASTED`,
        bottomText: 'CAN YOU BEAT ME? 🤔',
        textColor: '#FF2E97', // Hot pink
      };
    }

    // High spenders - flex the money
    if (stats.totalSpent >= 10000) { // $100+
      return {
        topText: 'I SPENT $100+ ON THIS',
        middleText: 'MY WALLET IS CRYING 😭',
        bottomText: 'DOWNLOAD IF UR ALSO DUMB',
        textColor: '#FF2E97',
      };
    }

    // High taps - flex the dedication
    if (stats.totalTaps >= 10000) {
      return {
        topText: `${stats.totalTaps.toLocaleString()} TAPS`,
        middleText: 'I NEED HELP 🆘',
        bottomText: 'THIS APP IS ADDICTING',
        textColor: '#FF2E97',
      };
    }

    // Default - relatable shame
    return {
      topText: 'WHY DID I DOWNLOAD THIS',
      middleText: `$${spentDollars} FOR NOTHING`,
      bottomText: 'DONT BE LIKE ME 💀',
      textColor: '#FF2E97',
    };
  }

  /**
   * Generate video with text overlay and audio
   */
  static async generateShareVideo(stats: UserStats): Promise<string> {
    // TEMPORARILY DISABLED - FFMPEG NOT CONFIGURED YET
    throw new Error('Video generation temporarily disabled. Feature will be re-enabled after initial build.');

    /* ORIGINAL CODE - RE-ENABLE AFTER FIXING GRADLE CONFIG
    try {
      console.log('🎥 Starting video generation...');

      // Select random background video (1-5)
      const bgVideoNumber = Math.floor(Math.random() * 5) + 1;
      const bgVideoPath = `${this.CACHE_DIR}/bg${bgVideoNumber}.mp4`;

      // Check if background video exists
      const bgExists = await RNFS.exists(bgVideoPath);
      if (!bgExists) {
        throw new Error(`Background video bg${bgVideoNumber}.mp4 not found. Please add video assets.`);
      }

      // Audio path
      const audioPath = `${this.CACHE_DIR}/bgm.mp3`;
      const audioExists = await RNFS.exists(audioPath);

      // Output path
      const timestamp = Date.now();
      const outputPath = `${this.CACHE_DIR}/fidget_tax_${timestamp}.mp4`;

      // Get viral template
      const template = this.getViralTemplate(stats);

      // Build FFmpeg command
      const command = this.buildFFmpegCommand({
        inputVideo: bgVideoPath,
        inputAudio: audioExists ? audioPath : undefined,
        outputPath,
        template,
      });

      console.log('🎬 Running FFmpeg:', command);

      // Execute FFmpeg
      const session = await FFmpegKit.execute(command);
      const returnCode = await session.getReturnCode();

      if (ReturnCode.isSuccess(returnCode)) {
        console.log('✅ Video generated successfully:', outputPath);
        return outputPath;
      } else {
        const logs = await session.getOutput();
        console.error('❌ FFmpeg failed:', logs);
        throw new Error('Video generation failed');
      }
    } catch (error) {
      console.error('❌ Video generation error:', error);
      throw error;
    }
    */
  }

  /**
   * Build FFmpeg command for video with text overlay
   */
  private static buildFFmpegCommand(params: {
    inputVideo: string;
    inputAudio?: string;
    outputPath: string;
    template: VideoTemplate;
  }): string {
    const { inputVideo, inputAudio, outputPath, template } = params;

    // Text styling for maximum readability on mobile
    const fontSize = 80;
    const fontColor = template.textColor;
    const outlineColor = 'black';
    const outlineWidth = 8;

    // Build filter complex for text overlays
    // Top text - positioned at 20% from top
    // Middle text - centered
    // Bottom text - positioned at 80% from top
    const textFilters = [
      // Top text
      `drawtext=text='${this.escapeText(template.topText)}':fontfile=/system/fonts/Roboto-Bold.ttf:fontsize=${fontSize}:fontcolor=${fontColor}:borderw=${outlineWidth}:bordercolor=${outlineColor}:x=(w-text_w)/2:y=h*0.15`,

      // Middle text (larger, more emphasis)
      `drawtext=text='${this.escapeText(template.middleText)}':fontfile=/system/fonts/Roboto-Bold.ttf:fontsize=${fontSize + 20}:fontcolor=${fontColor}:borderw=${outlineWidth}:bordercolor=${outlineColor}:x=(w-text_w)/2:y=(h-text_h)/2`,

      // Bottom text
      `drawtext=text='${this.escapeText(template.bottomText)}':fontfile=/system/fonts/Roboto-Bold.ttf:fontsize=${fontSize}:fontcolor=${fontColor}:borderw=${outlineWidth}:bordercolor=${outlineColor}:x=(w-text_w)/2:y=h*0.75`,
    ].join(',');

    // Base command
    let command = `-i ${inputVideo}`;

    // Add audio if available
    if (inputAudio) {
      command += ` -i ${inputAudio}`;
    }

    // Add filters and output settings
    command += ` -vf "${textFilters}"`;
    command += ` -c:v libx264 -preset ultrafast -crf 28`;

    if (inputAudio) {
      command += ` -c:a aac -b:a 128k -shortest`;
    } else {
      command += ` -an`; // No audio
    }

    command += ` -y ${outputPath}`;

    return command;
  }

  /**
   * Escape text for FFmpeg
   */
  private static escapeText(text: string): string {
    return text
      .replace(/'/g, "'\\''")  // Escape single quotes
      .replace(/:/g, '\\:')     // Escape colons
      .replace(/\\/g, '\\\\');  // Escape backslashes
  }

  /**
   * Clean up old generated videos
   */
  static async cleanupOldVideos(): Promise<void> {
    // TEMPORARILY DISABLED - FFMPEG NOT CONFIGURED YET
    console.log('Video cleanup temporarily disabled');

    /* ORIGINAL CODE - RE-ENABLE AFTER FIXING GRADLE CONFIG
    try {
      const files = await RNFS.readDir(this.CACHE_DIR);
      const oldVideos = files.filter(file =>
        file.name.startsWith('fidget_tax_') && file.name.endsWith('.mp4')
      );

      for (const video of oldVideos) {
        await RNFS.unlink(video.path);
      }

      console.log(`🧹 Cleaned up ${oldVideos.length} old videos`);
    } catch (error) {
      console.error('Error cleaning up videos:', error);
    }
    */
  }
}
