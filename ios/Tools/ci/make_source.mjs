#!/usr/bin/env node
/**
 * AltStore / SideStore source (v2 format, plan §9.2) for the rolling release, validated against the built IPA.
 * Usage: make_source.mjs <ipa> <version> <build> <notes-file> <out>
 */
import crypto from 'node:crypto';
import fs from 'node:fs';

const [ipa, version, build, notesFile, outFile] = process.argv.slice(2);
const repo = process.env.GITHUB_REPOSITORY ?? 'Kivoou/Hurghada_Resorts_v1';
const base = `https://github.com/${repo}/releases/download/ios-latest`;
const bytes = fs.readFileSync(ipa);
const notes = fs.existsSync(notesFile) ? fs.readFileSync(notesFile, 'utf8').trim().slice(0, 1500) : '';
const source = {
  name: 'HRG Resorts',
  identifier: 'io.github.kivoou.hurghadaresorts.source',
  sourceURL: `${base}/source.json`,
  apps: [{
    name: 'HRG Resorts',
    bundleIdentifier: 'io.github.kivoou.hurghadaresorts',
    developerName: repo.split('/')[0],
    subtitle: 'Red Sea resorts, ranked honestly',
    localizedDescription: '135 beach resorts on the Hurghada–Safaga coast with one score from Tripadvisor, HolidayCheck and Google. Offline. Nothing missing is guessed.',
    iconURL: `https://raw.githubusercontent.com/${repo}/main/ios/App/Resources/Assets.xcassets/AppIcon.appiconset/AppIcon-1024.png`,
    tintColor: '#5FD3C8',
    category: 'travel',
    versions: [{
      version, buildVersion: String(build), date: new Date().toISOString(), localizedDescription: notes,
      downloadURL: `${base}/HurghadaResorts.ipa`, size: bytes.length,
      sha256: crypto.createHash('sha256').update(bytes).digest('hex'), minOSVersion: '27.0',
    }],
    appPermissions: {
      entitlements: ['com.apple.security.application-groups'],
      privacy: { NSLocationWhenInUseUsageDescription: 'Shows where you are on the resort map.' },
    },
  }],
  news: [],
};
// Q-R2: the source must describe this exact IPA.
const v = source.apps[0].versions[0];
if (!v.size || v.sha256.length !== 64 || !/^\d+\.\d+\.\d+$/.test(version) || !/^\d+$/.test(String(build))) throw new Error('invalid source');
fs.writeFileSync(outFile, `${JSON.stringify(source, null, 2)}\n`);
console.log(`source.json: ${version} (${build}) · ${v.size} bytes · sha256 ${v.sha256.slice(0, 12)}`);
