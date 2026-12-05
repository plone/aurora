import { describe, expect, it } from 'vitest';
import { failureMessage, messages, roleMessage } from './messages';

describe('failureMessage', () => {
  it('chooses the panel text by status', () => {
    expect(failureMessage(400)).toBe(messages.failureBadRequest);
    expect(failureMessage(403)).toBe(messages.failureForbidden);
    expect(failureMessage(404)).toBe(messages.failureNotFound);
    expect(failureMessage(418)).toBe(messages.failureOther);
    expect(failureMessage(502)).toBe(messages.failureServer);
    expect(failureMessage(undefined)).toBe(messages.failureNetwork);
  });

  it('tells a change Plone did not apply from a network error', () => {
    expect(failureMessage(undefined, 'notApplied')).toBe(
      messages.failureNotApplied,
    );
  });

  it('says when a user was only partly cleared before a delete failed', () => {
    expect(failureMessage(504, 'partiallyCleared')).toBe(
      messages.failurePartiallyCleared,
    );
  });
});

describe('roleMessage', () => {
  it('knows the core roles only', () => {
    expect(roleMessage('Editor')).toBe(messages.roleEditor);
    expect(roleMessage('toString')).toBeUndefined();
    expect(roleMessage('Custom')).toBeUndefined();
  });
});
