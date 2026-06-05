# Diagrams — Meridian

These diagrams are derived from the actual code in this repository. Node
names map to real files and routes. Where a capability is applied selectively
(rather than to every route) that is called out, so the diagrams stay honest
to what the code does.

---

## 1. Architecture

How the pieces connect: the browser only ever talks to our own `/api/*`
routes, which fan out to external providers. API keys stay server-side.

```mermaid
graph TD
  subgraph Browser["Browser (client)"]
    UI["Dashboard shell<br/>components/Dashboard.tsx"]
    Tabs["16 tab views<br/>components/tabs/*"]
    Hooks["SWR data hooks<br/>hooks/use*.ts"]
    ES["EventSource<br/>hooks/useLiveStream.ts"]
    UI --> Tabs --> Hooks
    UI --> ES
  end

  subgraph Server["Next.js App Router (server)"]
    Routes["18 API routes<br/>app/api/*/route.ts"]
    Stream["SSE stream<br/>app/api/stream/route.ts"]
    subgraph Shared["Shared server utilities"]
      CB["Circuit breaker<br/>lib/circuit-breaker.ts<br/>(markets, energy)"]
      Zod["Zod validation<br/>lib/schemas.ts<br/>(markets, ai-query)"]
      ISR["ISR cache<br/>next: { revalidate }"]
    end
    Routes --> Shared
  end

  subgraph External["External providers"]
    EXT["Open-Meteo · USGS · CoinGecko · Frankfurter<br/>disease.sh · REST Countries · NASA · Open Notify<br/>NOAA SWPC · OpenAQ · GitHub · Hacker News · World Bank"]
    LLM["LLM provider<br/>(AI query)"]
  end

  Hooks -->|"GET /api/*"| Routes
  ES -->|"GET /api/stream (SSE)"| Stream
  Routes -->|"fetch()"| EXT
  Routes -->|"ai-query"| LLM
  Stream --> EXT
```

---

## 2. Data Flow Diagram (DFD)

How a single data domain moves from an upstream source to the rendered UI.
Stores are the two caches: the server-side ISR cache and SWR's in-memory
client cache.

```mermaid
flowchart LR
  SRC[/"External API<br/>(source)"/]

  subgraph RouteHandler["Process: app/api/&lt;domain&gt;/route.ts"]
    P1["fetch upstream"]
    P2["circuit breaker<br/>(markets, energy)"]
    P3["Zod validate / safeParse<br/>(markets, ai-query)"]
    P4["normalize to domain type<br/>lib/types.ts"]
    P1 --> P2 --> P3 --> P4
  end

  ISR[("ISR cache<br/>next: { revalidate }")]
  SWR[("SWR client cache")]
  SINK["Tab UI<br/>MetricCard · DataTable · charts"]

  SRC --> P1
  P4 --> ISR
  ISR -->|"JSON response"| SWR
  SWR --> SINK
  SINK -.->|"refreshInterval poll"| SWR
```

---

## 3. Core sequence — a data tab lifecycle (markets)

The markets route is the fullest path: it goes through the circuit breaker
and Zod validation. Other tabs follow the same shape, minus whichever of
those two steps their route does not use.

```mermaid
sequenceDiagram
  participant U as User
  participant T as MarketsTab
  participant H as useMarkets (SWR)
  participant R as /api/markets
  participant CB as circuit breaker
  participant API as CoinGecko
  participant Z as CryptoMarketSchema

  U->>T: open Markets tab
  T->>H: mount → subscribe to /api/markets
  H->>R: GET /api/markets
  alt ISR cache fresh (< 60s)
    R-->>H: cached JSON
  else cache stale or empty
    R->>CB: execute(fetch)
    alt breaker closed
      CB->>API: fetch markets
      API-->>CB: raw JSON
      CB->>Z: safeParse(raw)
      Z-->>R: typed coins (or [] on failure)
    else breaker open
      CB-->>R: fallback [] (short-circuit)
    end
    R-->>H: JSON { coins, ... }
  end
  H-->>T: { data, isLoading, error }
  T-->>U: render cards + table
  loop every refreshInterval
    H->>R: revalidate in background
  end
```
