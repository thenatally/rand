#!/usr/bin/env node
import { randomBytes as _randomBytes, randomUUID, randomInt } from 'crypto';

const args: string[] = process.argv.slice(2);
const bytesFlag: boolean = args.includes('-B');
const cmd: string = args[0];
let arg: string = args[1];

const bitsFlag: boolean = args.includes('-b');

const originalLog = console.log;

console.log = (...args) => originalLog(...args.map(String));

function usage(code: number = 1): never {
    console.log(`Usage: rand <command> [args...]
Commands:
  uuid4                Generate a random UUID v4
  hex <length>         Generate a random hex string of given length
  base62 <length>      Generate a random base62 string of given length
  base64 <length>      Generate a random base64 string of given length
  base64url <length>   Generate a random base64url string of given length
  dec <length>         Generate a random decimal string of given length
  oct <length>         Generate a random octal string of given length
  bin <length>         Generate a random binary string of given length
  int <max>            Generate a random integer from 0 to max-1
  password <length>    Generate a random password (A-Za-z0-9!@#$%^&*)
  help                 Show this help message
`);
    process.exit(code);
}

function getUniformBase64Char(): string {
    const chars: string = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    while (true) {
        const byte = randomBytes(1)[0];
        if (byte < 248) {
            return chars[byte % 62];
        }
    }
}

function getUniformBase64UrlChar(): string {
    const chars: string = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
    const byte = randomBytes(1)[0];
    return chars[byte % 64];
}

function getUniformDecimalChar(): string {
    while (true) {
        const byte = randomBytes(1)[0];
        if (byte < 250) {
            return String(byte % 10);
        }
    }
}

function getUniformOctalChar(): string {
    const byte = randomBytes(1)[0];
    return String(byte % 8);
}

function toBinChunk(bytes: Buffer): string {
    return BigInt('0x' + bytes.toString('hex')).toString(2);
}

function getUniformPasswordChar(): string {
    const chars: string = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*';
    while (true) {
        const byte = randomBytes(1)[0];
        if (byte < 210) {
            return chars[byte % 70];
        }
    }
}

function randomPassword(len: number): string {
    let out: string = '';
    for (let i = 0; i < len; i++) {
        out += getUniformPasswordChar();
    }
    return out;
}

function randomBytes(length: number): Buffer {
    return _randomBytes(length);
}

function getUniformBase62Char(): string {
    const chars: string = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
    while (true) {
        const byte = randomBytes(1)[0];
        if (byte < 248) {
            return chars[byte % 62];
        }
    }
}

if (!cmd) usage();

function getLen(len: number, bitsPerChar: number): number {
    if (bytesFlag) {
        len = Math.ceil(len * 8 / bitsPerChar);
    }
    if (bitsFlag) {
        len = Math.ceil(len / bitsPerChar);
    }
    return len;
}

function printError(msg: string): never {
    console.error('Error:', msg);
    process.exit(1);
}

try {
    switch (cmd) {
        case 'help':
            usage(0);
        case 'uuid4':
            if (typeof randomUUID === 'function') {
                console.log(randomUUID());
            } else {
                const bytes: Buffer = randomBytes(16);
                bytes[6] = (bytes[6] & 0x0f) | 0x40;
                bytes[8] = (bytes[8] & 0x3f) | 0x80;
                const hex: string = bytes.toString('hex');
                console.log([
                    hex.substring(0, 8),
                    hex.substring(8, 12),
                    hex.substring(12, 16),
                    hex.substring(16, 20),
                    hex.substring(20, 32)
                ].join('-'));
            }
            break;
        case 'hex': {
            let len: number = parseInt(arg, 10);
            if (!len || len <= 0) usage();
            len = getLen(len, 4);
            let out: string = '';
            const chunk: number = 1024;
            while (out.length < len) {
                const n: number = Math.ceil(Math.min(chunk, len - out.length) / 2);
                out += randomBytes(n).toString('hex');
            }
            console.log(out.slice(0, len));
            break;
        }
        case 'base64url': {
            let len: number = parseInt(arg, 10);
            if (!len || len <= 0) usage();
            len = getLen(len, 6);
            let out: string = '';
            while (out.length < len) {
                out += getUniformBase64UrlChar();
            }
            console.log(out.slice(0, len));
            break;
        }
        case 'base64': {
            let len: number = parseInt(arg, 10);
            if (!len || len <= 0) usage();
            len = getLen(len, 6);
            let out: string = '';
            while (out.length < len) {
                out += getUniformBase64Char();
            }
            console.log(out.slice(0, len));
            break;
        }
        case 'base62': {
            let len: number = parseInt(arg, 10);
            if (!len || len <= 0) usage();
            len = getLen(len, 5.95);
            let out: string = '';
            while (out.length < len) {
                out += getUniformBase62Char();
            }
            console.log(out.slice(0, len));
            break;
        }
        case 'dec': {
            let len: number = parseInt(arg, 10);
            if (!len || len <= 0) usage();
            len = getLen(len, 3.32);
            let out: string = '';
            while (out.length < len) {
                out += getUniformDecimalChar();
            }
            console.log(out.slice(0, len));
            break;
        }
        case 'oct': {
            let len: number = parseInt(arg, 10);
            if (!len || len <= 0) usage();
            len = getLen(len, 3);
            let out: string = '';
            while (out.length < len) {
                out += getUniformOctalChar();
            }
            console.log(out.slice(0, len));
            break;
        }
        case 'bin': {
            let len: number = parseInt(arg, 10);
            if (!len || len <= 0) usage();
            if (bytesFlag) {
                len = len * 8;
            }
            let out: string = '';
            const chunk: number = 64;
            while (out.length < len) {
                const n: number = Math.ceil(chunk / 8);
                let str: string = toBinChunk(randomBytes(n));
                while (str.length < chunk) str = '0' + str;
                out += str;
            }
            console.log(out.slice(0, len));
            break;
        }
        case 'int': {
            let max: number = Number(arg);
            if (!max || max <= 0 || !Number.isFinite(max)) usage();
            if (!Number.isSafeInteger(max)) {
                printError('The "max" argument for int must be a safe integer (<= 2^53-1). Received: ' + arg);
            }

            if (typeof randomInt === 'function') {
                try {
                    console.log(randomInt(max));
                } catch (e: any) {
                    printError('Failed to generate random int: ' + e.message);
                }
            } else {
                const bytes: Buffer = randomBytes(4);
                const num: number = bytes.readUInt32BE(0);
                console.log(num % max);
            }
            break;
        }
        case 'password': {
            let len: number = parseInt(arg, 10);
            if (!len || len <= 0) usage();
            len = getLen(len, 6.13);
            console.log(randomPassword(len));
            break;
        }
        default:
            usage();
    }
} catch (e: any) {
    printError(e && e.message ? e.message : e);
}
