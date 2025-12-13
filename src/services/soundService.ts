import { AudioPlayer, setAudioModeAsync, createAudioPlayer } from 'expo-audio';

type SoundType = 'achievement' | 'escalation' | 'rage' | 'bubble' | 'audit';

class SoundService {
  private sounds: Map<SoundType, AudioPlayer | null> = new Map();
  private isEnabled: boolean = true;
  private isInitialized: boolean = false;

  async initialize() {
    if (this.isInitialized) return;

    try {
      // Set audio mode for sound effects
      await setAudioModeAsync({
        playsInSilentMode: true,
      });

      // Preload sounds
      await this.loadSounds();
      this.isInitialized = true;
    } catch (error) {
      console.warn('Failed to initialize sound service:', error);
    }
  }

  private async loadSounds() {
    try {
      // Load achievement sound
      const achievementSound = createAudioPlayer(
        require('../../assets/audio/achievement.mp3')
      );
      this.sounds.set('achievement', achievementSound);

      // Load escalation sound
      const escalationSound = createAudioPlayer(
        require('../../assets/audio/escalation.mp3')
      );
      this.sounds.set('escalation', escalationSound);

      // Load rage popup sound
      const rageSound = createAudioPlayer(
        require('../../assets/audio/rage.mp3')
      );
      this.sounds.set('rage', rageSound);

      // Load bubble pop sound for tax evasion mode
      const bubbleSound = createAudioPlayer(
        require('../../assets/audio/bubble.mp3')
      );
      this.sounds.set('bubble', bubbleSound);

      // Load audit sound (siren for tax audit)
      const auditSound = createAudioPlayer(
        require('../../assets/audio/siren.mp3')
      );
      this.sounds.set('audit', auditSound);
    } catch (error) {
      console.warn('Failed to load some sounds:', error);
      // Set sounds to null if they fail to load
      this.sounds.set('achievement', null);
      this.sounds.set('escalation', null);
      this.sounds.set('rage', null);
      this.sounds.set('bubble', null);
      this.sounds.set('audit', null);
    }
  }

  async play(type: SoundType) {
    if (!this.isEnabled || !this.isInitialized) return;

    try {
      const sound = this.sounds.get(type);
      if (sound) {
        // Reset to beginning and play
        await sound.seekTo(0);
        sound.play();
      }
    } catch (error) {
      console.warn(`Failed to play ${type} sound:`, error);
    }
  }

  async playAchievement() {
    await this.play('achievement');
  }

  async playEscalation() {
    await this.play('escalation');
  }

  async playRage() {
    await this.play('rage');
  }

  async playBubble() {
    await this.play('bubble');
  }

  async playAudit() {
    await this.play('audit');
  }

  setEnabled(enabled: boolean) {
    this.isEnabled = enabled;
  }

  isAudioEnabled() {
    return this.isEnabled;
  }

  async cleanup() {
    try {
      for (const [type, sound] of this.sounds.entries()) {
        if (sound) {
          sound.release();
        }
      }
      this.sounds.clear();
      this.isInitialized = false;
    } catch (error) {
      console.warn('Failed to cleanup sounds:', error);
    }
  }
}

export const soundService = new SoundService();
