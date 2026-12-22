// Quick check that a running backend answers: node test-api.js [http://localhost:8082/api]
import process from 'node:process';
const API = process.argv[2] || 'http://localhost:8082/api';
let failed = false;

const check = async (name, path, expected, body) => {
    const res = await fetch(API + path, body && {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    }).catch((e) => ({ status: e.cause?.code || e.message }));
    const ok = res.status === expected;
    failed ||= !ok;
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}: ${res.status}`);
};

await check('health', '/actuator/health', 200);
await check('SIP calculator', '/v1/calculators/sip-stepup/calculate', 200,
    { monthlySIP: 10000, expectedAnnualReturnPercent: 12, years: 10, annualStepupPercent: 0 });
await check('portfolio needs a sign-in', '/v1/portfolio/holdings/user', 401);
process.exitCode = failed ? 1 : 0;
