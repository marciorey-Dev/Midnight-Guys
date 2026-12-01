import fs from 'fs';
import path from 'path';

const manifestPath = path.resolve('android/app/src/main/AndroidManifest.xml');
if (fs.existsSync(manifestPath)) {
  let manifest = fs.readFileSync(manifestPath, 'utf8');
  if (!manifest.includes('android:screenOrientation')) {
    manifest = manifest.replace(
      /<activity([^>]*android:name="\.MainActivity"[^>]*)>/,
      '<activity$1 android:screenOrientation="sensorLandscape">'
    );
    fs.writeFileSync(manifestPath, manifest, 'utf8');
  }
}

const stringsPath = path.resolve('android/app/src/main/res/values/strings.xml');
if (fs.existsSync(stringsPath)) {
  let strings = fs.readFileSync(stringsPath, 'utf8');
  strings = strings.replace(/<string name="app_name">[^<]*<\/string>/, '<string name="app_name">Midnight Guys</string>');
  strings = strings.replace(/<string name="title_activity_main">[^<]*<\/string>/, '<string name="title_activity_main">Midnight Guys</string>');
  fs.writeFileSync(stringsPath, strings, 'utf8');
}
