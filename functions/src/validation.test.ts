import assert from 'node:assert/strict';
import test from 'node:test';
import { hasMatchingVerifiedTasks, isValidGiveawayTaskCount } from './validation.js';

test('giveaways accept the specified range of two to four required tasks', () => {
  assert.equal(isValidGiveawayTaskCount([]), false);
  assert.equal(isValidGiveawayTaskCount([{ id: 'one' }]), false);
  assert.equal(isValidGiveawayTaskCount([{ id: 'one' }, { id: 'two' }]), true);
  assert.equal(isValidGiveawayTaskCount([{ id: 'one' }, { id: 'two' }, { id: 'three' }, { id: 'four' }]), true);
  assert.equal(isValidGiveawayTaskCount([{ id: 'one' }, { id: 'two' }, { id: 'three' }, { id: 'four' }, { id: 'five' }]), false);
  assert.equal(isValidGiveawayTaskCount(null), false);
});

test('entry verification is valid only when every current task is verified', () => {
  const tasks = [
    { id: 'discord', platform: 'DISCORD', url: 'https://discord.gg/example', verificationMethod: 'DISCORD_SERVER' },
    { id: 'channel', platform: 'YOUTUBE', url: 'https://youtube.com/@example', verificationMethod: 'YOUTUBE' },
  ];
  const records = tasks.map((task) => ({ socialLinkId: task.id, platform: task.platform, taskUrl: task.url, verificationMethod: task.verificationMethod, status: 'verified' }));
  assert.equal(hasMatchingVerifiedTasks(tasks, records), true);
  assert.equal(hasMatchingVerifiedTasks(tasks, records.slice(0, 1)), false);
  assert.equal(hasMatchingVerifiedTasks(tasks, records.map((record, index) => index === 1 ? { ...record, taskUrl: 'https://youtube.com/@changed' } : record)), false);
  assert.equal(hasMatchingVerifiedTasks(tasks, records.map((record, index) => index === 1 ? { ...record, status: 'awaiting_review' } : record)), false);
});