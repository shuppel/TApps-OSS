# Tempo Audio Files

This directory contains audio files for timer notifications and alerts.

## Required Files

Place the following audio files in this directory:

| File               | Purpose                          | Duration | Notes                  |
| ------------------ | -------------------------------- | -------- | ---------------------- |
| `alert.wav`        | Timer complete (single timebox)  | 1-2 sec  | Clear attention sound  |
| `approval.wav`     | Session complete (all timeboxes) | 2-3 sec  | Celebratory/triumphant |
| `swish.flac`       | Gentle warning (5 min, 1 min)    | <1 sec   | Soft, non-intrusive    |
| `button-click.wav` | Urgent warning (30 sec)          | <1 sec   | Sharper alert          |

## File Specs

- **Formats**: MP3, WAV, OGG, or FLAC
- **Size**: Keep each file under 50KB for fast loading
- **Sample rate**: 44.1kHz or 22.05kHz recommended
- **Channels**: Mono is sufficient

## Fallback Behavior

If audio files are missing, the system will automatically generate fallback tones using the Web Audio API. The user experience will be functional but less polished.

## User Preferences

Users can control audio playback through Settings > Notifications:

- **Default**: Full volume
- **Gentle**: Reduced volume (50%)
- **None**: Audio muted (silent)

## Free Audio Sources

- [Pixabay Sound Effects](https://pixabay.com/sound-effects/) (royalty-free)
- [Freesound.org](https://freesound.org/) (CC licensed)
- Search terms: "notification chime", "timer ding", "success sound", "ui click"
