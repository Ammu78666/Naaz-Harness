import { describe,expect,it } from 'vitest';
import { validateBrowserProfileName } from './moli.js';

describe('encrypted browser profile names',()=>{
  it('accepts safe local profile identifiers',()=>{
    expect(validateBrowserProfileName('work-account')).toBe('work-account');
    expect(validateBrowserProfileName('client_2026')).toBe('client_2026');
  });
  it('rejects traversal, extensions and invalid characters',()=>{
    expect(()=>validateBrowserProfileName('../outside')).toThrow();
    expect(()=>validateBrowserProfileName('profile.json')).toThrow();
    expect(()=>validateBrowserProfileName('two words')).toThrow();
    expect(()=>validateBrowserProfileName('')).toThrow();
  });
});
