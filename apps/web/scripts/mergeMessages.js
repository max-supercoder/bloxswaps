/* eslint-disable @typescript-eslint/no-var-requires */
const fs = require('fs');
const path = require('path');
const axios = require('axios');
const dotenv = require('dotenv');

dotenv.config();

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const localesDir = path.join(process.cwd(), 'messages');
const defaultLocale = 'en';
const deeplApiKey = process.env.DEEPL_API_KEY; // Put this in your .env file

function loadJson(locale) {
  const filePath = path.join(localesDir, `${locale}.json`);
  return fs.existsSync(filePath) ? JSON.parse(fs.readFileSync(filePath, 'utf8')) : {};
}

function writeJson(locale, data) {
  const filePath = path.join(localesDir, `${locale}.json`);
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
}

async function translateWithDeepL(text, targetLang) {
  await sleep(250); // throttle requests (adjust if needed)

  try {
    const response = await axios.post(
      'https://api-free.deepl.com/v2/translate',
      new URLSearchParams({
        auth_key: deeplApiKey,
        text,
        target_lang: targetLang.toUpperCase(),
      }),
      {
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
      }
    );

    return response.data.translations[0].text;
  } catch (err) {
    console.error('❌ DeepL translation failed:', err.message);
    return '[TODO] ' + text;
  }
}

// Recursively match keys and translate missing ones
async function syncMessages(base, target, targetLang) {
  const result = {};

  for (const key in base) {
    const baseVal = base[key];
    const targetVal = target[key];

    if (typeof baseVal === 'object' && baseVal !== null) {
      result[key] =
        typeof targetVal === 'object' && targetVal !== null
          ? await syncMessages(baseVal, targetVal, targetLang)
          : await markAllAsTranslated(baseVal, targetLang);
    } else {
      if (key in target) {
        result[key] = targetVal;
      } else {
        result[key] = await translateWithDeepL(baseVal, targetLang);
      }
    }
  }

  return result;
}

async function markAllAsTranslated(obj, targetLang) {
  const result = {};
  for (const key in obj) {
    if (typeof obj[key] === 'object' && obj[key] !== null) {
      result[key] = await markAllAsTranslated(obj[key], targetLang);
    } else {
      result[key] = await translateWithDeepL(obj[key], targetLang);
    }
  }
  return result;
}

// MAIN
(async () => {
  if (!deeplApiKey) {
    console.error('❌ DEEPL_API_KEY is missing. Add it to your .env file.');
    process.exit(1);
  }

  const baseMessages = loadJson(defaultLocale);
  const locales = fs
    .readdirSync(localesDir)
    .map((file) => path.basename(file, '.json'))
    .filter((locale) => locale !== defaultLocale);

  for (const locale of locales) {
    const targetMessages = loadJson(locale);
    console.log(`🔄 Translating missing keys for locale: ${locale}`);
    const synced = await syncMessages(baseMessages, targetMessages, locale);
    writeJson(locale, synced);
    console.log(`✅ Synced and translated messages into ${locale}.json`);
  }
})();
