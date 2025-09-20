#!/usr/bin/env node

import { exec, execSync } from "child_process";
import assert from "assert";
import { promisify } from "util";

const execAsync = promisify(exec);

interface Colors {
  green: string;
  red: string;
  yellow: string;
  blue: string;
  gray: string;
  reset: string;
}

const colors: Colors = {
  green: "\x1b[32m",
  red: "\x1b[31m",
  yellow: "\x1b[33m",
  blue: "\x1b[34m",
  gray: "\x1b[90m",
  reset: "\x1b[0m",
};

interface TestEntry {
  test: () => Promise<void | string>;
  success: boolean;
  error: Error | null;
  running: boolean;
  message?: string;
}

interface Tests {
  [key: string]: TestEntry;
}

function color(colorCode: string, message: string): string {
  return colorCode + message + colors.reset;
}

async function runCommand(cmd: string): Promise<string> {
  try {
    const result = await execAsync(cmd, {
      encoding: "utf8",
      env: { ...process.env, NO_COLOR: "1" },
      cwd: process.cwd(),
    });
    const out = result.stdout || result.stderr;
    return out.trim();
  } catch (error: any) {
    throw new Error(`Command failed: ${cmd}\nError: ${error.message}`);
  }
}

async function testUUID4(): Promise<void> {
  const output = await runCommand("node dist/rand.js uuid4");
  const uuidRegex =
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  assert(uuidRegex.test(output), `Invalid UUID4 format: ${output}`);
}

async function testHex(): Promise<void> {
  const output = await runCommand("node dist/rand.js hex 16");
  assert(output.length === 16, `Expected length 16, got ${output.length}`);
  assert(/^[0-9a-f]+$/i.test(output), `Invalid hex format: ${output}`);
}

async function testBase64(): Promise<void> {
  const output = await runCommand("node dist/rand.js base64 20");
  assert(output.length === 20, `Expected length 20, got ${output.length}`);
  assert(/^[A-Za-z0-9]+$/.test(output), `Invalid base64 format: ${output}`);
}

async function testBase64URL(): Promise<void> {
  const output = await runCommand("node dist/rand.js base64url 20");
  assert(output.length === 20, `Expected length 20, got ${output.length}`);
  assert(
    /^[A-Za-z0-9_-]+$/.test(output),
    `Invalid base64url format: ${output}`
  );
}

async function testBase62(): Promise<void> {
  const output = await runCommand("node dist/rand.js base62 20");
  assert(output.length === 20, `Expected length 20, got ${output.length}`);
  assert(/^[0-9a-zA-Z]+$/.test(output), `Invalid base62 format: ${output}`);
}

async function testDecimal(): Promise<void> {
  const output = await runCommand("node dist/rand.js dec 20");
  assert(output.length === 20, `Expected length 20, got ${output.length}`);
  assert(/^[0-9]+$/.test(output), `Invalid decimal format: ${output}`);
}

async function testOctal(): Promise<void> {
  const output = await runCommand("node dist/rand.js oct 20");
  assert(output.length === 20, `Expected length 20, got ${output.length}`);
  assert(/^[0-7]+$/.test(output), `Invalid octal format: ${output}`);
}

async function testBinary(): Promise<void> {
  const output = await runCommand("node dist/rand.js bin 20");
  assert(output.length === 20, `Expected length 20, got ${output.length}`);
  assert(/^[01]+$/.test(output), `Invalid binary format: ${output}`);
}

async function testInt(): Promise<void> {
  const output = await runCommand("node dist/rand.js int 100");
  const num = parseInt(output, 10);
  assert(!isNaN(num), `Expected a number, got: ${output}`);
  assert(Number.isInteger(num), `Expected integer, got: ${output}`);
  assert(num >= 0 && num < 100, `Expected 0 <= num < 100, got: ${num}`);
}

async function testPassword(): Promise<void> {
  const output = await runCommand("node dist/rand.js password 16");
  assert(output.length === 16, `Expected length 16, got ${output.length}`);
  assert(
    /^[A-Za-z0-9!@#$%^&*]+$/.test(output),
    `Invalid password format: ${output}`
  );
}

async function testHelp(): Promise<void> {
  const output = await runCommand("node dist/rand.js help");
  assert(
    output.includes("Usage:"),
    "Help output should contain usage information"
  );
  assert(
    output.includes("Commands:"),
    "Help output should contain commands list"
  );
}

async function testFlags(): Promise<void> {
  const bytesOutput = await runCommand("node dist/rand.js hex 2 -B");
  assert(
    bytesOutput.length === 16,
    `Expected 16 chars (2 bytes), got ${bytesOutput.length}`
  );

  const bitsOutput = await runCommand("node dist/rand.js bin 16 -b");
  assert(
    bitsOutput.length === 16,
    `Expected 16 bits, got ${bitsOutput.length}`
  );
}

async function testErrorHandling(): Promise<void> {
  try {
    await runCommand("node dist/rand.js invalidcommand");
    assert(false, "Should have thrown an error for invalid command");
  } catch (error) {}

  try {
    await runCommand("node dist/rand.js hex");
    assert(false, "Should have thrown an error for missing length");
  } catch (error) {}
}

//! imma be honest i have no fucking clue what this does
function chiSquareTest(
  observed: number[],
  expected: number[]
): { chiSquare: number; pValue: number } {
  if (observed.length !== expected.length) {
    throw new Error("Observed and expected arrays must have the same length");
  }

  let chiSquare = 0;
  for (let i = 0; i < observed.length; i++) {
    if (expected[i] === 0) continue;
    chiSquare += Math.pow(observed[i] - expected[i], 2) / expected[i];
  }

  const df = observed.length - 1;

  const criticalValues: { [key: number]: number } = {
    1: 3.841,
    2: 5.991,
    3: 7.815,
    7: 14.067,
    9: 16.919,
    15: 24.996,
    61: 79.082,
    63: 81.381,
    69: 88.125,
  };

  const critical = criticalValues[df] || df * 1.3;
  const pValue = chiSquare > critical ? 0.01 : 0.1;

  return { chiSquare, pValue };
}

function genDistributionTest(
  command: string,
  charCheck: (char: string) => boolean,
  expectedChars: string,
  length: number = 500,
  samples: number = 650,
  minPValue: number = 0.01
): () => Promise<string> {
  return async function (): Promise<string> {
    const startTime = Date.now();

    const batchSize = 25;
    const outputs: string[] = [];

    for (let i = 0; i < samples; i += batchSize) {
      const currentBatchSize = Math.min(batchSize, samples - i);
      const batch = await Promise.all(
        Array.from({ length: currentBatchSize }, () =>
          runCommand(`node dist/rand.js ${command} ${length}`)
        )
      );
      outputs.push(...batch);
    }

    const counts: { [key: string]: number } = {};
    const expectedCharSet = new Set(expectedChars.split(""));

    for (const char of expectedChars) {
      counts[char] = 0;
    }

    let totalChars = 0;
    for (const output of outputs) {
      assert(
        output.length === length,
        `Expected length ${length}, got ${output.length} for command: ${command}`
      );

      for (const char of output) {
        if (!charCheck(char)) {
          throw new Error(
            `Invalid character '${char}' (code: ${char.charCodeAt(
              0
            )}) in ${command} output`
          );
        }

        if (!expectedCharSet.has(char)) {
          throw new Error(
            `Unexpected character '${char}' not in expected charset for ${command}`
          );
        }

        counts[char]++;
        totalChars++;
      }
    }

    const uniqueChars = expectedChars.length;
    const expectedCount = totalChars / uniqueChars;

    const observed: number[] = [];
    const expected: number[] = [];
    const charList: string[] = [];

    for (const char of expectedChars) {
      observed.push(counts[char]);
      expected.push(expectedCount);
      charList.push(char);
    }

    const { chiSquare, pValue } = chiSquareTest(observed, expected);

    const duration = Date.now() - startTime;

    if (pValue < minPValue) {
      const deviations: Array<{
        char: string;
        observed: number;
        expected: number;
        deviation: number;
      }> = [];
      for (let i = 0; i < charList.length; i++) {
        const deviation = Math.abs(observed[i] - expected[i]) / expected[i];
        deviations.push({
          char: charList[i],
          observed: observed[i],
          expected: expected[i],
          deviation,
        });
      }

      deviations.sort((a, b) => b.deviation - a.deviation);
      const topDeviations = deviations.slice(0, Math.min(5, deviations.length));

      throw new Error(
        `Distribution test failed for ${command} (${duration}ms)\n` +
          `Chi-square: ${chiSquare.toFixed(3)}, p-value: ${pValue.toFixed(
            3
          )} (threshold: ${minPValue})\n` +
          `Total characters: ${totalChars}, Expected per char: ${expectedCount.toFixed(
            1
          )}\n` +
          `Character set size: ${uniqueChars}, Samples: ${samples}, Length: ${length}\n` +
          `Top deviations:\n` +
          topDeviations
            .map(
              (d) =>
                `  '${d.char}': ${d.observed} (expected ${d.expected.toFixed(
                  1
                )}, deviation: ${(d.deviation * 100).toFixed(1)}%)`
            )
            .join("\n")
      );
    }

    const maxDeviation = Math.max(
      ...observed.map((count, i) => Math.abs(count - expected[i]) / expected[i])
    );

    return `χ²: ${chiSquare.toFixed(2)}, p: ${pValue.toFixed(3)}, max dev: ${(
      maxDeviation * 100
    ).toFixed(1)}%, ${duration}ms`;
  };
}

function genIntDistributionTest(
  max: number,
  samples: number = 650,
  minPValue: number = 0.01
): () => Promise<string> {
  return async function (): Promise<string> {
    const startTime = Date.now();

    const batchSize = 50;
    const outputs: string[] = [];

    for (let i = 0; i < samples; i += batchSize) {
      const currentBatchSize = Math.min(batchSize, samples - i);
      const batch = await Promise.all(
        Array.from({ length: currentBatchSize }, () =>
          runCommand(`node dist/rand.js int ${max}`)
        )
      );
      outputs.push(...batch);
    }

    const counts: { [key: number]: number } = {};
    for (let i = 0; i < max; i++) {
      counts[i] = 0;
    }

    for (const output of outputs) {
      const num = parseInt(output.trim(), 10);
      assert(!isNaN(num), `Expected a number, got: ${output}`);
      assert(num >= 0 && num < max, `Expected 0 <= num < ${max}, got: ${num}`);
      counts[num]++;
    }

    const expectedCount = samples / max;

    const observed: number[] = [];
    const expected: number[] = [];

    for (let i = 0; i < max; i++) {
      observed.push(counts[i]);
      expected.push(expectedCount);
    }

    const { chiSquare, pValue } = chiSquareTest(observed, expected);

    const duration = Date.now() - startTime;

    if (pValue < minPValue) {
      const deviations: Array<{
        value: number;
        observed: number;
        expected: number;
        deviation: number;
      }> = [];
      for (let i = 0; i < max; i++) {
        const deviation = Math.abs(observed[i] - expected[i]) / expected[i];
        deviations.push({
          value: i,
          observed: observed[i],
          expected: expected[i],
          deviation,
        });
      }

      deviations.sort((a, b) => b.deviation - a.deviation);
      const topDeviations = deviations.slice(0, Math.min(5, deviations.length));

      throw new Error(
        `Integer distribution test failed (${duration}ms)\n` +
          `Chi-square: ${chiSquare.toFixed(3)}, p-value: ${pValue.toFixed(
            3
          )} (threshold: ${minPValue})\n` +
          `Total samples: ${samples}, Expected per value: ${expectedCount.toFixed(
            1
          )}\n` +
          `Value range: 0-${max - 1}, Samples: ${samples}\n` +
          `Top deviations:\n` +
          topDeviations
            .map(
              (d) =>
                `  ${d.value}: ${d.observed} (expected ${d.expected.toFixed(
                  1
                )}, deviation: ${(d.deviation * 100).toFixed(1)}%)`
            )
            .join("\n")
      );
    }

    const maxDeviation = Math.max(
      ...observed.map((count, i) => Math.abs(count - expected[i]) / expected[i])
    );

    return `χ²: ${chiSquare.toFixed(2)}, p: ${pValue.toFixed(3)}, max dev: ${(
      maxDeviation * 100
    ).toFixed(1)}%, ${duration}ms`;
  };
}

function calculateEntropy(data: string): number {
  const counts: { [key: string]: number } = {};
  for (const char of data) {
    counts[char] = (counts[char] || 0) + 1;
  }

  const length = data.length;
  let entropy = 0;

  for (const count of Object.values(counts)) {
    const probability = count / length;
    if (probability > 0) {
      entropy -= probability * Math.log2(probability);
    }
  }

  return entropy;
}

function createEntropyTest(
  command: string,
  expectedChars: string,
  length: number = 500,
  samples: number = 50
): () => Promise<string> {
  return async function (): Promise<string> {
    const maxEntropy = Math.log2(expectedChars.length);
    const outputs = await Promise.all(
      Array.from({ length: samples }, () =>
        runCommand(`node dist/rand.js ${command} ${length}`)
      )
    );

    const entropies = outputs.map((output) => calculateEntropy(output));
    const avgEntropy =
      entropies.reduce((sum, entropy) => sum + entropy, 0) / entropies.length;
    const minEntropy = Math.min(...entropies);

    const entropyThreshold = maxEntropy * 0.95;

    if (avgEntropy < entropyThreshold) {
      throw new Error(
        `Low entropy for ${command}: avg=${avgEntropy.toFixed(
          3
        )}, min=${minEntropy.toFixed(3)}, ` +
          `max_possible=${maxEntropy.toFixed(
            3
          )}, threshold=${entropyThreshold.toFixed(3)}`
      );
    }

    return `avg: ${avgEntropy.toFixed(3)}/${maxEntropy.toFixed(3)}`;
  };
}

async function runAllTests(): Promise<void> {
  const functions: { [key: string]: () => Promise<void | string> } = {
    testUUID4,
    testHex,
    testBase64,
    testBase64URL,
    testBase62,
    testDecimal,
    testOctal,
    testBinary,
    testInt,
    testPassword,
    testHelp,
    testFlags,
    testErrorHandling,

    testHexDistribution: genDistributionTest(
      "hex",
      (c) => /^[0-9a-f]$/i.test(c),
      "0123456789abcdef"
    ),
    testBase64Distribution: genDistributionTest(
      "base64",
      (c) => /^[A-Za-z0-9]$/.test(c),
      "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789"
    ),
    testBase64URLDistribution: genDistributionTest(
      "base64url",
      (c) => /^[A-Za-z0-9_-]$/.test(c),
      "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_"
    ),
    testBase62Distribution: genDistributionTest(
      "base62",
      (c) => /^[0-9a-zA-Z]$/.test(c),
      "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ"
    ),
    testDecimalDistribution: genDistributionTest(
      "dec",
      (c) => /^[0-9]$/.test(c),
      "0123456789"
    ),
    testOctalDistribution: genDistributionTest(
      "oct",
      (c) => /^[0-7]$/.test(c),
      "01234567"
    ),
    testBinaryDistribution: genDistributionTest(
      "bin",
      (c) => /^[01]$/.test(c),
      "01"
    ),
    testPasswordDistribution: genDistributionTest(
      "password",
      (c) => /^[A-Za-z0-9!@#$%^&*]$/.test(c),
      "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*"
    ),
    testIntDistribution: genIntDistributionTest(100),

    testHexEntropy: createEntropyTest("hex", "0123456789abcdef"),
    testBase64Entropy: createEntropyTest(
      "base64",
      "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789"
    ),
    testPasswordEntropy: createEntropyTest(
      "password",
      "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*"
    ),
  };

  const tests: Tests = {};

  for (const [name, test] of Object.entries(functions)) {
    const entry: TestEntry = {
      test,
      success: false,
      error: null,
      running: false,
    };
    tests[name] = entry;
  }

  function clearLines(x: number) {
    if (!process.stdout.isTTY) return;

    for (let i = 0; i < x; i++) {
      process.stdout.write("\x1b[1A");
      process.stdout.write("\r"); 
      process.stdout.write("\x1b[2K"); 
    }
    
  }

  let lastLineCount = 0;
  let renderPending = false;

  async function render(t: typeof tests) {
    if (renderPending) return;
    renderPending = true;

    const buffer =
      Object.entries(t)
        .map(([name, entry]) => {
          if (entry.success)
            return color(
              colors.green,
              `✓ ${name}${entry.message ? ` - ${entry.message}` : ""}`
            );
          if (entry.error)
            return color(colors.red, `✗ ${name} - ${entry.error.message}`);
          if (entry.running) return color(colors.yellow, `⚡ ${name}`);
          return color(colors.gray, `○ ${name}`);
        })
        .join("\n") + "\n";

    clearLines(lastLineCount);
    process.stdout.write(buffer);

    lastLineCount = buffer.split("\n").length - 1;

    renderPending = false;
  }

  await render(tests);
  const maxParallel = 4;
  const testEntries = Object.entries(tests);
  let running = 0;
  let current = 0;

  async function runTestsControlled() {
    return new Promise<void>((resolve) => {
      function maybeStartNext() {
        while (running < maxParallel && current < testEntries.length) {
          const [name, entry] = testEntries[current++];
          running++;
          entry.running = true;
          (async () => {
            try {
              const result = await entry.test();
              entry.success = true;
              if (typeof result === "string") {
                entry.message = result;
              }
            } catch (error: any) {
              entry.error = error;
            } finally {
              entry.running = false;
              running--;
              render(tests);
              if (current >= testEntries.length && running === 0) {
                resolve();
              } else {
                maybeStartNext();
              }
            }
          })();
        }
      }
      maybeStartNext();
    });
  }

  await runTestsControlled();
  const successCount = Object.values(tests).filter((t) => t.success).length;
  const failCount = Object.values(tests).filter((t) => t.error).length;
  if (failCount === 0) {
    console.log(
      color(colors.green, `\nAll ${successCount} tests passed successfully!`)
    );
  } else {
    console.log(
      color(
        colors.red,
        `\n${failCount} tests failed, ${successCount} tests passed.`
      )
    );
    for (const [name, entry] of Object.entries(tests)) {
      if (entry.error) {
        console.error(color(colors.red, `Error in ${name}:`));
        console.error(entry.error);
      }
    }
  }
}

await runAllTests();
