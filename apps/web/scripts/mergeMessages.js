/* eslint-disable @typescript-eslint/no-var-requires */
const fs = require("node:fs");
const path = require("node:path");
const axios = require("axios");
const dotenv = require("dotenv");

dotenv.config();

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const localesDir = path.join(process.cwd(), "messages");
const defaultLocale = "en";
const deeplApiKey = process.env.DEEPL_API_KEY; // Put this in your .env file

// Configuration for retries and fallbacks
const RETRY_CONFIG = {
  maxRetries: 3,
  baseDelay: 1000, // 1 second
  maxDelay: 30000, // 30 seconds
  backoffMultiplier: 2,
};

// Simple fallback translations for common terms
const FALLBACK_TRANSLATIONS = {
  de: {
    Menu: "Menü",
    Close: "Schließen",
    Loading: "Laden",
    Success: "Erfolg",
    Error: "Fehler",
    Failed: "Fehlgeschlagen",
    Cancel: "Abbrechen",
    Next: "Weiter",
    Back: "Zurück",
    Continue: "Fortfahren",
    Trade: "Handel",
    Trades: "Handel",
    Users: "Benutzer",
    System: "System",
  },
  es: {
    Menu: "Menú",
    Close: "Cerrar",
    Loading: "Cargando",
    Success: "Éxito",
    Error: "Error",
    Failed: "Fallido",
    Cancel: "Cancelar",
    Next: "Siguiente",
    Back: "Atrás",
    Continue: "Continuar",
    Trade: "Comercio",
    Trades: "Comercios",
    Users: "Usuarios",
    System: "Sistema",
  },
  fr: {
    Menu: "Menu",
    Close: "Fermer",
    Loading: "Chargement",
    Success: "Succès",
    Error: "Erreur",
    Failed: "Échoué",
    Cancel: "Annuler",
    Next: "Suivant",
    Back: "Retour",
    Continue: "Continuer",
    Trade: "Commerce",
    Trades: "Commerces",
    Users: "Utilisateurs",
    System: "Système",
  },
  pl: {
    Menu: "Menu",
    Close: "Zamknij",
    Loading: "Ładowanie",
    Success: "Sukces",
    Error: "Błąd",
    Failed: "Niepowodzenie",
    Cancel: "Anuluj",
    Next: "Dalej",
    Back: "Wstecz",
    Continue: "Kontynuuj",
    Trade: "Handel",
    Trades: "Handel",
    Users: "Użytkownicy",
    System: "System",
  },
  pt: {
    Menu: "Menu",
    Close: "Fechar",
    Loading: "Carregando",
    Success: "Sucesso",
    Error: "Erro",
    Failed: "Falhado",
    Cancel: "Cancelar",
    Next: "Próximo",
    Back: "Voltar",
    Continue: "Continuar",
    Trade: "Comércio",
    Trades: "Comércios",
    Users: "Usuários",
    System: "Sistema",
  },
  ru: {
    Menu: "Меню",
    Close: "Закрыть",
    Loading: "Загрузка",
    Success: "Успех",
    Error: "Ошибка",
    Failed: "Неудача",
    Cancel: "Отмена",
    Next: "Далее",
    Back: "Назад",
    Continue: "Продолжить",
    Trade: "Торговля",
    Trades: "Торговля",
    Users: "Пользователи",
    System: "Система",
  },
};

function loadJson(locale) {
  const filePath = path.join(localesDir, `${locale}.json`);
  return fs.existsSync(filePath) ? JSON.parse(fs.readFileSync(filePath, "utf8")) : {};
}

function writeJson(locale, data) {
  const filePath = path.join(localesDir, `${locale}.json`);
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), "utf8");
}

// Get fallback translation if available
function getFallbackTranslation(text, targetLang) {
  const fallbacks = FALLBACK_TRANSLATIONS[targetLang];
  return fallbacks?.[text] ? fallbacks[text] : null;
}

// Enhanced translation function with retries and fallbacks
async function translateWithDeepL(text, targetLang, retryCount = 0) {
  // First, check if we have a fallback translation
  const fallback = getFallbackTranslation(text, targetLang);

  // Calculate delay for exponential backoff
  const delay = Math.min(
    RETRY_CONFIG.baseDelay * RETRY_CONFIG.backoffMultiplier ** retryCount,
    RETRY_CONFIG.maxDelay,
  );

  await sleep(delay);

  try {
    const response = await axios.post(
      "https://api-free.deepl.com/v2/translate",
      new URLSearchParams({
        auth_key: deeplApiKey,
        text,
        target_lang: targetLang.toUpperCase(),
      }),
      {
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          Authorization: `DeepL-Auth-Key ${deeplApiKey}`,
        },
        timeout: 10000, // 10 second timeout
      },
    );

    return response.data.translations[0].text;
  } catch (err) {
    const isRateLimit = err.response?.status === 429;
    const isRetryable = isRateLimit || err.code === "ECONNRESET" || err.code === "ETIMEDOUT";

    if (isRetryable && retryCount < RETRY_CONFIG.maxRetries) {
      console.warn(
        `⚠️  DeepL API error (attempt ${retryCount + 1}/${RETRY_CONFIG.maxRetries + 1}): ${
          err.message
        }`,
      );
      console.log(`🔄 Retrying in ${delay}ms...`);
      return translateWithDeepL(text, targetLang, retryCount + 1);
    }

    // If we have a fallback, use it instead of [TODO]
    if (fallback) {
      console.log(`✅ Using fallback translation for "${text}" -> "${fallback}"`);
      return fallback;
    }

    // Last resort: return original text (better than [TODO])
    console.error(`❌ DeepL translation failed after ${retryCount + 1} attempts: ${err.message}`);
    console.log(`📝 Keeping original text: "${text}"`);

    throw Error(`Translation process failed ${err.message}`);
    // return text; // Return original text instead of [TODO]
  }
}

// Count missing keys for progress tracking
function countMissingKeys(base, target) {
  let count = 0;

  for (const key in base) {
    const baseVal = base[key];
    const targetVal = target[key];

    if (typeof baseVal === "object" && baseVal !== null) {
      if (typeof targetVal === "object" && targetVal !== null) {
        count += countMissingKeys(baseVal, targetVal);
      } else {
        count += countMissingKeys(baseVal, {});
      }
    } else {
      if (!(key in target)) {
        count++;
      }
    }
  }

  return count;
}

// Enhanced sync with progress tracking
async function syncMessages(base, target, targetLang, progressCallback) {
  const result = {};

  for (const key in base) {
    const baseVal = base[key];
    const targetVal = target[key];

    if (typeof baseVal === "object" && baseVal !== null) {
      result[key] =
        typeof targetVal === "object" && targetVal !== null
          ? await syncMessages(baseVal, targetVal, targetLang, progressCallback)
          : await markAllAsTranslated(baseVal, targetLang, progressCallback);
    } else {
      if (key in target) {
        result[key] = targetVal;
      } else {
        result[key] = await translateWithDeepL(baseVal, targetLang);
        if (progressCallback) progressCallback();
      }
    }
  }

  return result;
}

async function markAllAsTranslated(obj, targetLang, progressCallback) {
  const result = {};
  for (const key in obj) {
    if (typeof obj[key] === "object" && obj[key] !== null) {
      result[key] = await markAllAsTranslated(obj[key], targetLang, progressCallback);
    } else {
      result[key] = await translateWithDeepL(obj[key], targetLang);
      if (progressCallback) progressCallback();
    }
  }
  return result;
}

// MAIN
(async () => {
  if (!deeplApiKey) {
    console.error("❌ DEEPL_API_KEY is missing. Add it to your .env file.");
    process.exit(1);
  }

  const baseMessages = loadJson(defaultLocale);
  const locales = fs
    .readdirSync(localesDir)
    .map((file) => (file.endsWith(".json") ? path.basename(file, ".json") : null))
    .filter((locale) => locale !== defaultLocale && locale !== null);

  console.log(`🚀 Starting translation process for ${locales.length} locales...`);
  console.log(`📊 Using enhanced fallback strategy with retries`);

  for (const locale of locales) {
    const targetMessages = loadJson(locale);
    const missingCount = countMissingKeys(baseMessages, targetMessages);

    if (missingCount === 0) {
      console.log(`✅ ${locale}: No missing keys, skipping...`);
      continue;
    }

    console.log(`🔄 ${locale}: Translating ${missingCount} missing keys...`);

    let translatedCount = 0;
    const progressCallback = () => {
      translatedCount++;
      if (translatedCount % 5 === 0 || translatedCount === missingCount) {
        console.log(`   📈 Progress: ${translatedCount}/${missingCount} keys translated`);
      }
    };

    const startTime = Date.now();
    const synced = await syncMessages(baseMessages, targetMessages, locale, progressCallback);
    const endTime = Date.now();

    writeJson(locale, synced);
    console.log(`✅ ${locale}: Completed in ${((endTime - startTime) / 1000).toFixed(1)}s`);
  }

  console.log(`🎉 Translation process completed for all locales!`);
})();
