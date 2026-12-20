# Build the Stride & Still Android APK

This project has been prepared to build an installable **debug APK** using GitHub Actions. You do not need Android Studio or the Android SDK on your own computer.

## Steps

1. Create a **private** repository on GitHub.
2. Upload the contents of this project ZIP to the repository (upload the files inside `stride_still_src`, not the outer folder itself).
3. Open the repository's **Actions** tab. If prompted, enable GitHub Actions.
4. Select **Build Android APK** from the workflow list.
5. Click **Run workflow** and wait for the run to finish successfully.
6. Open the completed run. Under **Artifacts**, download `stride-and-still-android-apk`.
7. Extract the downloaded artifact ZIP. It contains `app-debug.apk`. Transfer that APK to the Android phone and install it. Android may ask you to allow installs from that source.

## Important

- This creates a debug APK for testing and direct installation. It is not a Play Store release bundle and is not a production release signing setup.
- Firebase configuration is included in the supplied project. Cloud features still depend on the friend's Firebase project, its Firestore rules, and authorized sign-in domains.
- The build workflow does not deploy the website. It packages the current React app into a native Android WebView using Capacitor.
- Keep the GitHub repository private unless the project owner explicitly approves public source-code sharing.
