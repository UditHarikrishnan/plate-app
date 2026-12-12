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
   npx expo install react react-native react-native-safe-area-context expo-status-bar expo-blur expo-camera @react-native-async-storage/async-storage @expo/vector-icons @supabase/supabase-js react-native-url-polyfill
   ```

4. Start the app:

   ```bash
   npx expo start
   ```

5. Scan the QR code with your iPhone camera. It opens in Expo Go.

Your Mac and iPhone need to be on the same Wi-Fi. On eduroam this often fails. If it does, run `npx expo start --tunnel` instead.

## Accounts and Circles (Supabase)

Plate saves everything to Supabase. The project URL and publishable key are in
`src/lib/supabase.js`. The publishable key is safe to include in the app because the
database security rules control what each person can see. The database setup is in
`supabase/schema.sql`.

- Sign up with email and password, then you stay signed in.
- Create a circle or join one with a 6-letter invite code.
- Plates you share appear in your circle's feed with the price and your streak.
  Friends never see your protein or calories.

## What works now

- **Today:** streak, the week's dots, today's plates, protein and weekly food budget.
- **Snap:** live camera with a scanner frame. Take a photo, then add the name, cost, protein and calories. If you've logged the same meal before, it fills in the numbers for you.
- **Circle:** real friend circles with invite codes, a shared feed and reactions.
- **Eats:** 12 cheap high-protein meals, filters, a pick of the day and "I made this" to log one.
- **Progress:** log workouts, see this week and the last 8 weeks.
- **You:** streak calendar, name, college and goals.

Everything is saved to your Plate account, with a copy on the phone so it opens fast. Long-press a plate or workout to remove it.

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

1. AI food scanning to fill in meals from the photo.
2. Nightly price updates for Cheap eats from supermarket data.
3. Apple Health sync for steps and runs.
