import { AudioPlayer, setAudioModeAsync, createAudioPlayer } from 'expo-audio';

type SoundType = 'achievement' | 'escalation' | 'rage';

class SoundService {
  private sounds: Map<SoundType, AudioPlayer | null> = new Map();
  private isEnabled: boolean = true;
  private isInitialized: boolean = false;

  async initialize() {
    if (this.isInitialized) return;

    try {
      // Set audio mode for sound effects
      await setAudioModeAsync({
        playsInSilentModeIOS: true,
        staysActiveInBackground: false,
        shouldDuckAndroid: true,
      });

      // Preload sounds
      await this.loadSounds();
      this.isInitialized = true;
      console.log('🔊 Sound service initialized');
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

      console.log('🔊 All sounds preloaded successfully');
    } catch (error) {
      console.warn('Failed to load some sounds:', error);
      // Set sounds to null if they fail to load
      this.sounds.set('achievement', null);
      this.sounds.set('escalation', null);
      this.sounds.set('rage', null);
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
      console.log('🔊 Sound service cleaned up');
    } catch (error) {
      console.warn('Failed to cleanup sounds:', error);
    }
  }
}

export const soundService = new SoundService();
