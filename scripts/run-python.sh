#!/bin/bash
echo "------------------------------------------"
echo "  Instagram Archive Viewer (Python)       "
echo "------------------------------------------"

# Automatically update the profile list manifest before starting
if command -v node &> /dev/null
then
    echo "Discovering profiles..."
    if [ -f "app/scripts/generate-profiles.js" ]; then
        node app/scripts/generate-profiles.js
    elif [ -f "profiles/generate-profiles.js" ]; then
        node profiles/generate-profiles.js
    fi
else
    echo "Warning: Node.js not found. Skipping profile discovery."
fi

echo "Starting local server at http://localhost:8000"
echo "The app will open automatically in a moment."
echo "Keep this terminal open while using the app."
echo "------------------------------------------"

# Open the dist folder directly with a trailing slash to avoid path resolution issues
(sleep 1.5 && (xdg-open http://localhost:8000/dist/ || open http://localhost:8000/dist/ || echo "Please manually open: http://localhost:8000/dist/")) &

# Serve the current directory using Python 3
python3 -m http.server 8000
