interface FunctionEvent {
  httpMethod: string;
  headers: Record<string, string | undefined>;
  body?: string | null;
  queryStringParameters?: Record<string, string | undefined> | null;
}

export type Handler = (event: FunctionEvent, context?: unknown) => Promise<{
  statusCode: number;
  headers?: Record<string, string>;
  body: string;
}>;
