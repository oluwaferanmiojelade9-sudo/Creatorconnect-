#!/data/data/com.termux/files/usr/bin/bash

echo "CREATORCONNECT GITHUB UPLOADER"
read -p "Enter GitHub username: " USERNAME
read -s -p "Enter GitHub token: " TOKEN
echo

printf '%s\n' "$TOKEN" | gh auth login --hostname github.com --git-protocol https --with-token

unset TOKEN

git remote set-url origin "https://github.com/$USERNAME/Creatorconnect-.git"

git push -u origin main
