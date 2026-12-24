declare namespace Deno {
  interface Env {
    get(name: string): string | undefined;
  }

  const env: Env;

  function serve(
    handler: (request: Request) => Response | Promise<Response>
  ): void;

  function makeTempFile(options?: { suffix?: string }): Promise<string>;
  function writeFile(path: string, data: Uint8Array): Promise<void>;
  function remove(path: string): Promise<void>;
}

declare module "jsr:@supabase/supabase-js@2" {
  export function createClient(
    supabaseUrl: string,
    supabaseKey: string,
    options?: Record<string, unknown>
  ): any;
}

declare module "npm:word-extractor@1.0.4" {
  interface ExtractedDocument {
    getBody(): string;
  }

  class WordExtractor {
    extract(filePath: string): Promise<ExtractedDocument>;
  }

  export default WordExtractor;
}

declare module "npm:pdf-parse@1.1.1" {
  interface PdfParseResult {
    text: string;
  }

  function pdfParse(data: Uint8Array): Promise<PdfParseResult>;

  export default pdfParse;
}

declare module "npm:mammoth@1.12.3" {
  interface MammothResult {
    value: string;
  }

  const mammoth: {
    extractRawText(input: { arrayBuffer: ArrayBuffer }): Promise<MammothResult>;
  };

  export default mammoth;
}
