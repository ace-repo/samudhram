# Samudhram app: installation (about 15 minutes, once)

## A. Put the app online (free, one time, on the laptop)
1. Create a free account at github.com and make a new PUBLIC repository named `samudhram`.
2. Click "uploading an existing file", drag in everything from the `app` folder (NOT the CSV files), then Commit.
3. Repo Settings > Pages > Source: "Deploy from a branch", branch `main`, folder `/ (root)`. Save.
4. After a minute your app is at `https://<your-github-name>.github.io/samudhram/`.

## B. Google Drive backup (one time)
1. console.cloud.google.com > new project "Samudhram".
2. APIs & Services > Library > enable "Google Drive API".
3. OAuth consent screen > External > fill app name and her Gmail > Publish app (the drive.file scope needs no review).
4. Credentials > Create credentials > OAuth client ID > Web application.
   Authorised JavaScript origin: `https://<your-github-name>.github.io` (no path).
5. Copy the Client ID. Paste it in Settings > Google Drive in the app, or into `config.js` before uploading.

## C. On her iPhone
1. Open the link in Safari > Share > Add to Home Screen.
2. Open the Samudhram icon > Settings > Import students (pick students_v2.csv from Files; AirDrop/email it first).
3. Settings: school name, her UPI ID and payee name.
4. Settings > Connect Google Drive. Backup goes to the folder "Samudhram App Data" > samudhram-data.json.
5. Students > Select all > Set monthly fee, then fix individual fees.

## New phone or laptop
Open the same link, Settings > Connect Google Drive: the latest backup loads automatically.
Also use Settings > Save a backup file now and then to keep a copy in iCloud Files.
