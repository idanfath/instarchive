import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Dynamic detection: are we running from app/scripts or is the script inside profiles/?
const isInsideProfiles = __dirname.endsWith('profiles');
const PROFILES_DIR = isInsideProfiles ? __dirname : path.resolve(__dirname, '../../profiles');

function decodeString(str) {
  if (!str || typeof str !== 'string') return str;
  try {
    const uint8 = new Uint8Array(str.split('').map(c => c.charCodeAt(0)));
    return new TextDecoder('utf-8').decode(uint8);
  } catch (e) {
    return str;
  }
}

async function generateProfiles() {
  if (!fs.existsSync(PROFILES_DIR)) {
    console.warn(`[generate-profiles] Profiles directory not found at ${PROFILES_DIR}. Creating it...`);
    fs.mkdirSync(PROFILES_DIR, { recursive: true });
  }

  const rawFolders = fs.readdirSync(PROFILES_DIR, { withFileTypes: true })
    .filter(dirent => dirent.isDirectory())
    .map(dirent => dirent.name);

  const allArchives = [];

  for (const folder of rawFolders) {
    const infoPath = path.join(PROFILES_DIR, folder, 'personal_information/personal_information/personal_information.json');
    const loginPath = path.join(PROFILES_DIR, folder, 'security_and_login_information/login_and_profile_creation/login_activity.json');
    
    let username = folder;
    let name = folder;
    let lastLoginTimestamp = 0;
    let inferredExportDate = null;

    // 1. Load Profile Identity
    if (fs.existsSync(infoPath)) {
      try {
        const data = JSON.parse(fs.readFileSync(infoPath, 'utf8'));
        const profileUser = data.profile_user?.[0]?.string_map_data;
        if (profileUser) {
          username = decodeString(profileUser.Username?.value) || username;
          name = decodeString(profileUser.Name?.value) || name;
        }
      } catch (err) {}
    }

    // 2. Inference Logic: Check folder name for instagram-[username]-YYYY-MM-DD-
    // Regex: ^instagram-[username]-(\d{4}-\d{2}-\d{2})-
    const folderPattern = new RegExp(`^instagram-${username}-(\\d{4}-\\d{2}-\\d{2})-`);
    const match = folder.match(folderPattern);
    if (match) {
      inferredExportDate = match[1];
    }

    // 3. Fallback: Last Login Timestamp
    if (fs.existsSync(loginPath)) {
      try {
        const data = JSON.parse(fs.readFileSync(loginPath, 'utf8'));
        const history = data.account_history_login_history || [];
        if (history.length > 0) {
          lastLoginTimestamp = Math.max(...history.map(h => h.string_map_data?.Time?.timestamp || 0));
        }
      } catch (err) {}
    }

    // 4. Generate individual manifest
    const profilePath = path.join(PROFILES_DIR, folder);
    const manifest = [];
    const findMessages = (dir, basePath = '') => {
      if (!fs.existsSync(dir)) return;
      const entries = fs.readdirSync(dir, { withFileTypes: true });
      for (const entry of entries) {
        const fullPath = path.join(dir, entry.name);
        const relPath = path.join(basePath, entry.name);
        if (entry.isDirectory()) {
          findMessages(fullPath, relPath);
        } else if (entry.name.startsWith('message_') && entry.name.endsWith('.json')) {
          manifest.push(`your_instagram_activity/messages/${relPath.split(path.sep).join('/')}`);
        }
      }
    };
    findMessages(path.join(profilePath, 'your_instagram_activity/messages/inbox'), 'inbox');
    findMessages(path.join(profilePath, 'your_instagram_activity/messages/message_requests'), 'message_requests');
    fs.writeFileSync(path.join(profilePath, 'manifest.json'), manifest.join('\n'));

    allArchives.push({
      folderName: folder,
      username,
      name,
      inferredExportDate,
      lastLoginTimestamp
    });
  }

  // Group by Username
  const groupsMap = {};
  allArchives.forEach(archive => {
    if (!groupsMap[archive.username]) {
      groupsMap[archive.username] = {
        username: archive.username,
        name: archive.name,
        archives: []
      };
    }
    
    // Determine the label for this specific folder
    let label = "";
    if (archive.inferredExportDate) {
      label = archive.inferredExportDate;
    } else if (archive.lastLoginTimestamp > 0) {
      const date = new Date(archive.lastLoginTimestamp * 1000);
      label = date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
    } else {
      label = archive.folderName;
    }

    groupsMap[archive.username].archives.push({
      folderName: archive.folderName,
      label,
      lastLoginTimestamp: archive.lastLoginTimestamp,
      inferredExportDate: archive.inferredExportDate
    });
  });

  // Final Pass: Ensure labels are unique within groups
  const finalGroups = Object.values(groupsMap).map(group => {
    const seenLabels = new Set();
    
    // Sort archives newest first
    group.archives.sort((a, b) => {
      if (a.inferredExportDate && b.inferredExportDate) {
        return b.inferredExportDate.localeCompare(a.inferredExportDate);
      }
      return b.lastLoginTimestamp - a.lastLoginTimestamp;
    });

    // Handle potential collisions
    group.archives = group.archives.map(a => {
      let uniqueLabel = a.label;
      if (seenLabels.has(uniqueLabel)) {
        uniqueLabel = `${a.label} (${a.folderName})`;
      }
      seenLabels.add(uniqueLabel);
      return { ...a, label: uniqueLabel };
    });

    return group;
  });

  fs.writeFileSync(path.join(PROFILES_DIR, 'profiles.json'), JSON.stringify(finalGroups, null, 2));
  console.log(`[generate-profiles] Grouped ${allArchives.length} folders into ${finalGroups.length} account groups.`);
}

generateProfiles();