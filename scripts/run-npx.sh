#!/bin/bash
# Check if npx is available
if ! command -v npx &> /dev/null
then
    echo "Error: npx could not be found. Please install Node.js to use this script."
    exit 1
fi

echo "------------------------------------------"
echo "  Instagram Archive Viewer (NPX)          "
echo "------------------------------------------"

# Automatically update the profile list manifest before starting
echo "Discovering profiles..."
if [ -f "app/scripts/generate-profiles.js" ]; then
    node app/scripts/generate-profiles.js
elif [ -f "profiles/generate-profiles.js" ]; then
    node profiles/generate-profiles.js
else
    echo "Discovery script not found, using existing manifest."
fi

echo "Starting local server at http://localhost:3000"
echo "The app will open automatically in a moment."
echo "Keep this terminal open while using the app."
echo "------------------------------------------"

# Open the dist folder directly with a trailing slash to avoid path resolution issues
(sleep 1.5 && (xdg-open http://localhost:3000/dist/ || open http://localhost:3000/dist/ || echo "Please manually open: http://localhost:3000/dist/")) &

# Serve the current directory
npx http-server -p 3000 .
