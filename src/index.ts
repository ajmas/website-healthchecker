import { getPage } from './PageFetcher.js';
import { readFile, access } from 'fs/promises';

const configFile = './config.json';
const defaultConfig: Config = {
  pageOptions: {
    processImages: true,
    processMetadata: true,
    processLinks: true,
    checkLinkStatus: false
  },
  sites: {}
}

let config: Config = {};
// type PageStatus = {
//   url?: string,
//   status: number,
//   statusText?: string
// }

// type ReportRow = {
//   pageUrl: string;
//   type: string;
//   external: boolean;
//   status: number;
// }

// const pagesToVisit: string[] = [];
// const visitedPages: Set<string> = new Set<string>();
// const pageStatuses: Record<string, number> = {};
// let baseUrl: string;

async function loadConfig () {
  try {
    await access(configFile);
    const data = await readFile(configFile, 'utf-8');
    if (data) {
      // TODO validate schema
      config = JSON.parse(data);
    }
  } catch {
    // ignore for now
  }
}

function getConfigForSite (hostname: string) {
  return config?.sites[hostname];
}

function showHelp () {
  console.error('usage: health-check <url>');
}

async function main () {


  const argv = process.argv;
  if (argv.length < 3) {
    showHelp();
    process.exit(-1);
  }

  const baseUrl = argv[2];

  if (!baseUrl) {
    showHelp();
    process.exit(-1);
  }

  await loadConfig();

  const hostname = (new URL(baseUrl)).hostname;
  const pageConfig = config.pageOptions ?? defaultConfig.pageOptions ?? {};
  const siteConfig = getConfigForSite((new URL(baseUrl)).hostname);

  let headers = siteConfig?.headers ?? {};

  console.log('Site hostname: ', hostname);
  console.log('Requests headers: ', JSON.stringify(headers));
  console.log('Page config: ', JSON.stringify(pageConfig));
  console.log();
  console.log('Page Information: ');
  console.log();
  const pageData = await getPage(baseUrl, headers, undefined, pageConfig);

  console.log(pageData);
}

main ().catch(error => console.error(error));