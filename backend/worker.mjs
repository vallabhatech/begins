import {createWorkbench} from '../src/services/workbench.ts';
import * as f from '../src/data/mockScenarios.ts';
let input = '';
for await (const chunk of process.stdin) input += chunk;
const {operation, args, state} = JSON.parse(input);
let next = state ?? f.createInitialSeedState();
const api = createWorkbench(() => next, value => { next = value; }, async () => {});
try {
  const result = await api[operation](...args);
  process.stdout.write(JSON.stringify({result, state: next}));
} catch (error) {
  process.stdout.write(JSON.stringify({error: error.message}));
}
