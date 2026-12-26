import {describe,it,expect} from 'vitest';
import {ModelConfigSchema} from '@naaz/models';
describe('CLI model configuration',()=>{it('accepts a local compatible endpoint',()=>{expect(ModelConfigSchema.parse({provider:'ollama',baseUrl:'http://127.0.0.1:11434/v1',model:'llama3.1'}).provider).toBe('ollama');});});