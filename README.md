# Plate

The food and fitness app for students. Snap your plates, keep your streak with friends, eat well on a budget and track your training.

## Run it on your iPhone

1. Install **Expo Go** from the App Store on your iPhone.
2. Open Terminal on your Mac and go into this folder:

   ```bash
   cd ~/Documents/plate
   ```

3. Install the packages (first time only):

   ```bash
   npm install
   npx expo install react react-native react-native-safe-area-context expo-status-bar expo-blur expo-camera @react-native-async-storage/async-storage @expo/vector-icons
   ```

4. Start the app:

   ```bash
   npx expo start
   ```

5. Scan the QR code with your iPhone camera. It opens in Expo Go.

Your Mac and iPhone need to be on the same Wi-Fi. On eduroam this often fails. If it does, run `npx expo start --tunnel` instead.

## What works now

- **Today:** streak, the week's dots, today's plates, protein and weekly food budget.
- **Snap:** live camera with a scanner frame. Take a photo, then add the name, cost, protein and calories. If you've logged the same meal before, it fills in the numbers for you.
- **Circle:** your shared plates plus three demo friends.
- **Eats:** 12 cheap high-protein meals, filters, a pick of the day and "I made this" to log one.
- **Progress:** log workouts, see this week and the last 8 weeks.
- **You:** streak calendar, name, college and goals.

Everything is saved on the phone for now. Long-press a plate or workout to remove it.

## Project layout

```
App.js                  tab bar and screen switching
src/store.js            all app data, saved with AsyncStorage
src/utils.js            dates, streaks, money
src/theme.js            colours and shadows
src/data/recipes.js     the Cheap eats list
src/components/ui.js    shared buttons, cards and inputs
src/screens/            one file per screen
```

## Next steps

1. Accounts and real friend circles with Supabase.
2. AI food scanning to fill in meals from the photo.
3. Nightly price updates for Cheap eats from supermarket data.
4. Apple Health sync for steps and runs.
