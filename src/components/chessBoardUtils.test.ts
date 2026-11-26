import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getBoardSizeClass,
  getDefaultFocusSquare,
  getPieceFullName,
  moveGridSquare,
} from './chessBoardUtils';
import { computeEffectiveGain } from '../audio/soundEngine';
import { BeforeInstallPromptEvent, consumeInstallPrompt, getPwaSnapshot } from '../pwa/pwaState';

test('getBoardSizeClass returns expected sizing classes', () => {
  assert.equal(getBoardSizeClass('compact'), 'max-w-[360px]');
  assert.equal(getBoardSizeClass('standard'), 'max-w-[490px]');
  assert.equal(getBoardSizeClass('large'), 'max-w-[600px]');
  assert.equal(getBoardSizeClass(undefined), 'max-w-[490px]');
});

test('getPieceFullName expands algebraic chess piece types', () => {
  assert.equal(getPieceFullName('p'), 'Pawn');
  assert.equal(getPieceFullName('n'), 'Knight');
  assert.equal(getPieceFullName('b'), 'Bishop');
  assert.equal(getPieceFullName('r'), 'Rook');
  assert.equal(getPieceFullName('q'), 'Queen');
  assert.equal(getPieceFullName('k'), 'King');
});

test('moveGridSquare navigates accurately in unflipped and flipped orientation with clamping', () => {
  assert.equal(getDefaultFocusSquare(false), 'a1');
  assert.equal(getDefaultFocusSquare(true), 'h8');

  // Unflipped: a1 at bottom-left, h8 at top-right
  assert.equal(moveGridSquare('e4', 'ArrowUp', false), 'e5');
  assert.equal(moveGridSquare('e4', 'ArrowDown', false), 'e3');
  assert.equal(moveGridSquare('e4', 'ArrowLeft', false), 'd4');
  assert.equal(moveGridSquare('e4', 'ArrowRight', false), 'f4');
  assert.equal(moveGridSquare('e4', 'Home', false), 'a4');
  assert.equal(moveGridSquare('e4', 'End', false), 'h4');

  // Edge clamping unflipped
  assert.equal(moveGridSquare('a8', 'ArrowUp', false), 'a8');
  assert.equal(moveGridSquare('a8', 'ArrowLeft', false), 'a8');
  assert.equal(moveGridSquare('h1', 'ArrowDown', false), 'h1');
  assert.equal(moveGridSquare('h1', 'ArrowRight', false), 'h1');

  // Flipped: h8 at bottom-left, a1 at top-right
  assert.equal(moveGridSquare('e4', 'ArrowUp', true), 'e3');
  assert.equal(moveGridSquare('e4', 'ArrowDown', true), 'e5');
  assert.equal(moveGridSquare('e4', 'ArrowLeft', true), 'f4');
  assert.equal(moveGridSquare('e4', 'ArrowRight', true), 'd4');
  assert.equal(moveGridSquare('e4', 'Home', true), 'h4');
  assert.equal(moveGridSquare('e4', 'End', true), 'a4');
});

test('computeEffectiveGain respects muted, quietMode, channelEnabled, and bounds', () => {
  assert.equal(
    computeEffectiveGain({
      muted: true,
      quietMode: false,
      masterVolume: 0.8,
      channelVolume: 0.8,
      channelEnabled: true,
    }),
    0
  );
  assert.equal(
    computeEffectiveGain({
      muted: false,
      quietMode: true,
      masterVolume: 0.8,
      channelVolume: 0.8,
      channelEnabled: true,
    }),
    0
  );
  assert.equal(
    computeEffectiveGain({
      muted: false,
      quietMode: false,
      masterVolume: 0.8,
      channelVolume: 0.5,
      channelEnabled: false,
    }),
    0
  );
  assert.ok(
    Math.abs(
      computeEffectiveGain({
        muted: false,
        quietMode: false,
        masterVolume: 0.5,
        channelVolume: 0.4,
        channelEnabled: true,
      }) - 0.2
    ) < 1e-9
  );
});

test('consumeInstallPrompt safely handles null, accepted, and throwing one-shot prompts', async () => {
  const unavailable = await consumeInstallPrompt(null);
  assert.deepEqual(unavailable, { consumed: false, outcome: 'unavailable' });

  const acceptedPrompt = {
    prompt: async () => {},
    userChoice: Promise.resolve({ outcome: 'accepted' as const, platform: 'web' }),
  } as unknown as BeforeInstallPromptEvent;

  const acceptedRes = await consumeInstallPrompt(acceptedPrompt);
  assert.deepEqual(acceptedRes, { consumed: true, outcome: 'accepted' });

  const throwingPrompt = {
    prompt: async () => {
      throw new Error('Already consumed');
    },
    userChoice: Promise.resolve({ outcome: 'dismissed' as const, platform: 'web' }),
  } as unknown as BeforeInstallPromptEvent;

  const failedRes = await consumeInstallPrompt(throwingPrompt);
  assert.deepEqual(failedRes, { consumed: true, outcome: 'dismissed' });
  assert.equal(getPwaSnapshot(), getPwaSnapshot());
});
