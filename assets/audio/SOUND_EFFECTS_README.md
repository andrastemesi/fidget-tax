# Sound Effects

Place the following sound effect files in this directory:

## Required Files:

### 1. `achievement.mp3`
- **Purpose**: Plays when user unlocks an achievement
- **Suggested sounds**:
  - Success chime (positive, rewarding)
  - "Level up" sound
  - Short fanfare
  - Coin collection sound
- **Duration**: 0.5-2 seconds
- **Volume**: Medium

### 2. `escalation.mp3`
- **Purpose**: Plays at special milestone taps (42, 250, 750, 1776, 2500, 4200, 6666)
- **Suggested sounds**:
  - Dramatic rising sound
  - Alert/notification tone
  - Cash register "cha-ching"
  - More impactful than rage popup sound
- **Duration**: 0.5-2 seconds
- **Volume**: Medium-High

### 3. `rage.mp3`
- **Purpose**: Plays for random rage popups (10% chance on non-milestone taps)
- **Suggested sounds**:
  - Short notification beep
  - Pop/click sound
  - Quick corporate "ding"
  - Subtle alert sound
- **Duration**: 0.3-1 second
- **Volume**: Medium-Low (shouldn't be too annoying since it's random)

## Sound Recommendations:

### Free Sound Resources:
- **Freesound.org** - Large library of CC-licensed sounds
- **Zapsplat.com** - Free sound effects with attribution
- **Mixkit.co** - Free sound effects, no attribution needed
- **YouTube Audio Library** - Royalty-free sound effects

### Sound Specs:
- **Format**: MP3
- **Bitrate**: 128kbps or higher
- **Sample Rate**: 44.1kHz
- **Size**: Keep under 100KB each for fast loading

## Testing:

The app will gracefully handle missing sound files by:
1. Logging a warning to console
2. Continuing to work without sounds
3. Not crashing or showing errors to users

## App Store Compliance:

Make sure any sounds you use:
- Are royalty-free or properly licensed
- Don't contain copyrighted music
- Are appropriate for all audiences
- Follow platform sound guidelines
