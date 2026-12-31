VERSION = 3
SCHEMA = f"""
PRAGMA user_version={VERSION};
CREATE TABLE resolved_media(item INTEGER PRIMARY KEY, data TEXT);
CREATE TABLE reactions(item INTEGER PRIMARY KEY, data TEXT);
CREATE TABLE snapshots(id INTEGER PRIMARY KEY, account TEXT, name TEXT, bio TEXT, folder TEXT UNIQUE, day TEXT, source TEXT,
    rank INTEGER, first INTEGER, last INTEGER);
CREATE TABLE files(snapshot INTEGER, section TEXT, kind TEXT, path TEXT, count INTEGER);
CREATE TABLE items(id INTEGER PRIMARY KEY, snapshot INTEGER, section TEXT, kind TEXT, thread TEXT,
    stamp INTEGER, title TEXT, body TEXT, links TEXT, media TEXT, identity INTEGER, creator TEXT, until INTEGER,
    combined INTEGER NOT NULL DEFAULT 0, copies INTEGER NOT NULL DEFAULT 1);
CREATE TABLE assets(id INTEGER PRIMARY KEY, snapshot INTEGER, path TEXT, UNIQUE(snapshot,path));
CREATE TABLE chats(snapshot INTEGER, thread TEXT, name TEXT, people TEXT, folder TEXT, PRIMARY KEY(snapshot,thread));
CREATE TABLE issues(snapshot INTEGER, path TEXT, reason TEXT);
"""
# Item ids are contiguous within a snapshot, which lets text search skip the others.
# `until` is the rank of the next snapshot of the account that repeats a message. In a
# merged view up to rank N, the newest copy of each message is the one with until > N.
INDEXES = """
UPDATE snapshots SET rank=r.rank FROM
    (SELECT id,row_number() OVER(ORDER BY day,id) rank FROM snapshots) r WHERE r.id=snapshots.id;
UPDATE snapshots SET first=r.first,last=r.last FROM
    (SELECT snapshot,min(id) first,max(id) last FROM items GROUP BY snapshot) r WHERE r.snapshot=snapshots.id;
UPDATE items SET until=r.until FROM
    (SELECT i.id,lead(s.rank,1,1<<40) OVER(PARTITION BY s.account,i.identity ORDER BY s.rank) until
    FROM items i JOIN snapshots s ON s.id=i.snapshot WHERE i.section='Messages') r WHERE r.id=items.id;
CREATE INDEX timeline ON items(snapshot,section,kind,stamp DESC,id DESC);
CREATE INDEX conversation ON items(snapshot,thread,stamp DESC,id DESC);
CREATE INDEX merged ON items(thread,stamp DESC,id DESC,snapshot,until) WHERE thread IS NOT NULL;
CREATE INDEX combined_timeline ON items(combined,section,kind,stamp DESC,id DESC) WHERE combined>0;
CREATE INDEX combined_conversation ON items(combined,thread,stamp DESC,id DESC) WHERE combined>0 AND thread IS NOT NULL;
CREATE INDEX creators ON items(snapshot,kind,creator,stamp) WHERE creator!='';
CREATE VIRTUAL TABLE search USING fts5(title,body,chat,tokenize='unicode61 remove_diacritics 2',prefix='1 2');
INSERT INTO search(rowid,title,body,chat) SELECT i.id,i.title,i.body,c.name FROM items i
LEFT JOIN chats c ON c.snapshot=i.snapshot AND i.thread=c.thread;
ANALYZE;
"""
