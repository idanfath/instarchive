#!/bin/bash
# Check if node is available
if ! command -v node &> /dev/null
then
    echo "Error: Node.js could not be found. Please install Node.js to use this script."
    exit 1
fi

echo "------------------------------------------"
echo "  Instagram Archive Viewer - Updating...  "
echo "------------------------------------------"

# Get the directory where this script is located
SCRIPT_DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"

# The discovery script is in the same directory as this shell script
if [ -f "$SCRIPT_DIR/generate-profiles.js" ]; then
    node "$SCRIPT_DIR/generate-profiles.js"
else
    echo "Error: generate-profiles.js script not found in $SCRIPT_DIR."
    exit 1
fi

echo "------------------------------------------"
echo "  Done! Please refresh your browser tab.  "
echo "------------------------------------------"
