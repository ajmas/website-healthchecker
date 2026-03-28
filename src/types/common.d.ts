type PageOptions = {
  processLinks?: boolean;
  processImages?: boolean;
  processMetadata?: boolean;
  checkLinkStatus?: boolean;
}

type SiteConfig = {
  headers?: Record<string, string>
}

type Config = {
  pageOptions?: PageOptions;
  sites?: Record<string, SiteConfig>;
}