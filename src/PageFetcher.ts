import * as cheerio from 'cheerio';
import axios, { AxiosError } from 'axios';
import { getMetadata } from 'page-metadata-parser';
import domino from 'domino';
import { extractOpenGraph } from '@devmehq/open-graph-extractor';

type ProcessPageOptions = {
  processLinks?: boolean;
  processImages?: boolean;
  processMetadata?: boolean;
  checkLinkStatus?: boolean;
}

type LinkInfo = {
  url: string;
  text?: string;
  title?: string;
  sameSite?: boolean;
  childPage?: boolean;
  status?: number;
}

type PageInformation = {
  url: string;
  linkedFrom?: string;
  status?: number;
  statusText?: string;
  headers: Record<string, unknown>;
  metadata: Record<string, unknown>;
  rawContent: string;
  data: unknown;
  links: LinkInfo[];
  images: LinkInfo[];
  css: LinkInfo[];
}

async function linkStatus (linkUrl: string, requestHeaders: Record<string, string>): Promise<number> {
  let status = 0;
  try {
    const response = await axios.get(linkUrl, { headers: requestHeaders });
    status = response.status;
  } catch (error) {
    if (error instanceof AxiosError) {
      status = error.status ?? -1;
    }
  }

  // console.log('STATUS', linkUrl, requestHeaders, status);

  return status;
}

function isSameSite(linkUrl: string, pageUrl: string): boolean {
  const linkHostname = (new URL(linkUrl)).hostname;
  const pageHostname = (new URL(pageUrl)).hostname;
  return linkHostname === pageHostname;
}

function processMetadata (rawContent: string, pageUrl: string) {
  const doc = domino.createWindow(rawContent).document;
  return {
    ...getMetadata(doc, pageUrl),
    ...extractOpenGraph(rawContent)
  };
}

function textContent (element: Element) {
  let content = '';
  const children = element.children;

  for (let i = 0; i < children.length; i++) {
    const textContent = children[i]?.textContent;
    if (textContent) {
      content += textContent;
    }
  }

  return content;
}

async function processPage (pageData: PageInformation, options: ProcessPageOptions = {}, requestHeaders: Record<string, string> = {}): Promise<PageInformation> {
  const pageUrl = pageData.url;
  const page: cheerio.CheerioAPI = cheerio.load(pageData.rawContent);

  if (options.processLinks) {
    const links = page('a');
    for (let i = 0; i < links.length; i++) {
      const cheerioElement = links[i];
      let href = cheerioElement?.attribs['href'];
      if (href && cheerioElement) {
        href = (new URL(href, pageUrl)).toString();

        const linkInfo: LinkInfo = {
          url: href,
          text: page(cheerioElement).text(),
          sameSite: isSameSite(href, pageUrl)
        };

        const title = cheerioElement.attribs['title'];
        if (title) {
          linkInfo.title = title;
        }

        pageData.links.push(linkInfo);
      }
    }

    if (options.checkLinkStatus) {
      for (let i = 0; i < pageData.links.length; i++) {
        const link = pageData.links[i];
        if (link) {
          link.status = await linkStatus(link.url, requestHeaders);
        }
      }
    }
  }

  if (options.processImages) {
    const images = page('img');
    for (let i = 0; i <  images.length; i++) {
      let src = images[i]?.attribs['src'];
      if (src) {
        src = (new URL(src, pageUrl)).toString();
        pageData.images.push({
          url: src,
          sameSite: isSameSite(src, pageUrl)
        });
      }
    }

    if (options.checkLinkStatus) {
      for (let i = 0; i < pageData.images.length; i++) {
        pageData.images[i].status = await linkStatus(pageData.images[i].url, requestHeaders);
      }
    }
  }

  if (options.processMetadata) {
    pageData.metadata = processMetadata(pageData.rawContent, pageUrl);
  }

  return pageData;
}

async function getPage (url: string, requestHeaders: Record<string, string>, linkedFrom?: string, options?: ProcessPageOptions) {
  let pageInformation: PageInformation = {
    url,
    linkedFrom,
    status: -1,
    statusText: undefined,
    headers: {},
    metadata: {},
    rawContent: '',
    data: undefined,
    links: [],
    images: [],
    css: []
  }

  try {
    const response = await axios.get(url, { headers: requestHeaders });

    pageInformation.status = response.status,
    pageInformation.statusText = response?.statusText;
    pageInformation.headers = response.headers;
    pageInformation.rawContent = response.data;
    pageInformation = await processPage(
      pageInformation,
      options,
      requestHeaders
    )
  } catch (error) {
    if (error instanceof AxiosError) {
      pageInformation.status = error.response?.status ?? error.status ?? -1;
      pageInformation.statusText = error.response?.statusText;
    } else {
      pageInformation.statusText = error?.toString()
    }
  }

  return pageInformation;
}

export { getPage }
