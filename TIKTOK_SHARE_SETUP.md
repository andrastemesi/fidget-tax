# 🎵 TikTok Video Sharing Setup Guide

## 📦 What's Been Installed

The following packages have been added for video generation and sharing:

1. **ffmpeg-kit-react-native** - Video processing and text overlay
2. **react-native-fs** - File system access for video assets
3. **react-native-share** - Native sharing to TikTok and other apps

## 🎬 Required Assets

### Background Videos

Create 5 background videos and place them in `assets/videos/`:

- `bg1.mp4`
- `bg2.mp4`
- `bg3.mp4`
- `bg4.mp4`
- `bg5.mp4`

**Specs:**
- **Format:** MP4 (H.264)
- **Resolution:** 1080x1920 (9:16 vertical - TikTok format)
- **Duration:** 10-15 seconds
- **Size:** Keep under 5MB each
- **Ideas:**
  - Money falling/burning animation
  - Slot machine/casino vibes
  - Crying wallet animation
  - Brain rot memes scrolling
  - Neon lights/cyberpunk aesthetic

**Where to find:**
- Pexels Videos (free stock)
- Pixabay (free stock)
- Create with Canva Video
- Commission on Fiverr

### Background Music

Add one audio file to `assets/audio/`:

- `bgm.mp3`

**Specs:**
- **Format:** MP3
- **Duration:** 10-15 seconds (matches video)
- **Bitrate:** 128kbps+
- **Size:** Keep under 500KB

**Important:** Use royalty-free music or trending TikTok sounds!

**Where to find:**
- Epidemic Sound
- Artlist
- YouTube Audio Library
- Uppbeat (free tier)

## 🚀 Deployment Steps

### 1. Add Asset Files

After creating/downloading your videos and audio:

```bash
# Copy assets to your project
cp path/to/bg1.mp4 assets/videos/bg1.mp4
cp path/to/bg2.mp4 assets/videos/bg2.mp4
cp path/to/bg3.mp4 assets/videos/bg3.mp4
cp path/to/bg4.mp4 assets/videos/bg4.mp4
cp path/to/bg5.mp4 assets/videos/bg5.mp4
cp path/to/bgm.mp3 assets/audio/bgm.mp3
```

### 2. Bundle Assets with App

For **Expo**, add to `metro.config.js`:

```javascript
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

config.resolver.assetExts.push(
  'mp4', // Video
  'mp3', // Audio
);

module.exports = config;
```

### 3. Copy Assets to App Cache

Assets need to be copied to device cache at runtime. Add this to your app initialization:

```typescript
import RNFS from 'react-native-fs';

async function initializeAssets() {
  const videos = ['bg1.mp4', 'bg2.mp4', 'bg3.mp4', 'bg4.mp4', 'bg5.mp4'];
  const audio = 'bgm.mp3';

  // Copy videos
  for (const video of videos) {
    const source = require('./assets/videos/' + video);
    const dest = `${RNFS.CachesDirectoryPath}/${video}`;

    // Check if already exists
    const exists = await RNFS.exists(dest);
    if (!exists) {
      await RNFS.copyFile(source, dest);
    }
  }

  // Copy audio
  const audioSource = require('./assets/audio/bgm.mp3');
  const audioDest = `${RNFS.CachesDirectoryPath}/bgm.mp3`;

  const audioExists = await RNFS.exists(audioDest);
  if (!audioExists) {
    await RNFS.copyFile(audioSource, audioDest);
  }
}
```

### 4. Rebuild the App

After installing packages, you **must rebuild**:

```bash
# iOS
npx expo run:ios

# Android
npx expo run:android
```

## 🎯 How It Works

### Video Generation Flow

1. User taps "SHARE TO TIKTOK" button
2. Service selects random background video (1-5)
3. Generates viral text overlay based on user stats:
   - **Rank #1:** "🏆 #1 BIGGEST LOSER 🏆"
   - **Rank #2-3:** Flex culture messages
   - **High spenders:** Money flex
   - **High taps:** Dedication flex
   - **Default:** Relatable shame
4. Merges video + audio + text using FFmpeg
5. Opens TikTok with pre-populated video
6. User adds caption and posts!

### Text Overlay Templates

The service automatically picks the most viral template based on:
- User's rank (top 3 get special treatment)
- Total money spent (high spenders flex differently)
- Total taps (dedication flex)

**Examples:**
```
Top Rank 1:
🏆 #1 BIGGEST LOSER 🏆
I WASTED $133.70
ON THE DUMBEST APP EVER

High Spender:
I SPENT $100+ ON THIS
MY WALLET IS CRYING 😭
DOWNLOAD IF UR ALSO DUMB

Default:
WHY DID I DOWNLOAD THIS
$4.20 FOR NOTHING
DONT BE LIKE ME 💀
```

## 📱 Usage

Add the button to your leaderboard or profile:

```tsx
import ShareToTikTokButton from '@/components/ShareToTikTokButton';

<ShareToTikTokButton
  userStats={{
    rank: userRank.rank,
    totalTaps: user.totalTaps,
    totalSpent: user.totalSpentCents,
    displayName: user.displayName,
  }}
  onShareStart={() => console.log('Generating video...')}
  onShareComplete={() => console.log('Shared!')}
  onShareError={(error) => console.error(error)}
/>
```

## 🎨 Viral Best Practices

### Text Overlays
- ✅ Large, bold text with thick outline
- ✅ High contrast (white/neon on black outline)
- ✅ Upper third, center, lower third positioning
- ✅ Short, punchy phrases
- ❌ Avoid small or thin text

### Content Strategy
- **Hook in 2 seconds:** Start with shocking stats
- **Relatable shame:** Everyone loves cringe humor
- **Call to action:** "Can you beat me?"
- **Flex culture:** Rank bragging works
- **FOMO:** "Don't be like me" makes people want to try

### Sound Selection
- Use trending TikTok sounds when possible
- Meme sounds work great (sad violin, coffin dance)
- Upbeat music for flex culture
- Sad/ironic music for shame content

## 🐛 Troubleshooting

**Video generation fails:**
- Check that all 5 videos exist in cache
- Verify video format is MP4 H.264
- Check FFmpeg logs in console

**TikTok won't open:**
- TikTok app must be installed
- Falls back to system share if not available
- Check deep link permissions

**Text doesn't show:**
- Verify font path (Android uses `/system/fonts/Roboto-Bold.ttf`)
- iOS may need different font configuration
- Check FFmpeg filter logs

**Videos too large:**
- Reduce CRF value (currently 28)
- Lower resolution to 720p
- Compress source videos more

## 🚀 Making It Go Viral

1. **Test different templates** - A/B test text overlays
2. **Use trending sounds** - Check TikTok trending page
3. **Post at peak times** - Evenings and weekends
4. **Add viral hashtags** - #brainrot #fidgettax #moneydown
5. **Engage with comments** - Reply to every comment
6. **Duet/Stitch enabled** - Let others react to your video
7. **Cross-post** - Share to Instagram Reels, YouTube Shorts

## 📊 Metrics to Track

- Share button click rate
- Video generation success rate
- TikTok deep link success rate
- Conversion from shared videos (use attribution links)

Good luck making it viral! 🚀💎
