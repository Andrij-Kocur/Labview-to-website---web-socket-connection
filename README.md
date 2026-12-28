# LabVIEW Order Scheduler

A web front end for a LabVIEW back end, linked by a WebSocket. LabVIEW reads order data from CSV files, sorts it and assigns it to the relevant parameters, then broadcasts it to a browser page that shows the orders live.

![Order Scheduler dashboard](docs/screenshot.png)

## Features

- Shows whether the page is connected to LabVIEW, and reconnects automatically if the link drops
- Shows the running order: product, type, recipe, size, batches and finished product bin
- Separate tabs for available and completed orders, with counts
- Create, edit, delete, load and complete orders from the browser
- Search, filter by type (Mash, Pellets, Crumbs) and sort by delivery date, creation date, completion date or type
- Flags overdue orders

## How it works

```mermaid
flowchart LR
    CSV[(CSV files)] <--> LV[LabVIEW<br>WebSocket server]
    LV <-- JSON over WebSocket --> WEB[Browser<br>HTML, CSS, JavaScript]
```

1. LabVIEW reads the order data from CSV and opens a WebSocket server.
2. The page connects and requests the order list.
3. LabVIEW replies with the orders and the running order number.
4. JavaScript places each value on the page.
5. Actions in the browser are sent back to LabVIEW as commands.

## Repository layout

| Path | Contents |
| --- | --- |
| `web/` | `index.html`, `main.css`, `scheduler.js` |
| `labview/` | LabVIEW project file |
| `data/` | Sample CSV and JSON order data |
| `docs/` | Screenshot |

## Requirements

- LabVIEW 2020 or later
- MediaMongrels Ltd WebSockets library for LabVIEW
- A modern web browser

## Getting started

1. Clone the repository.
2. Install the MediaMongrels WebSockets library in LabVIEW.
3. Open `labview/WebSockets_Examples.lvproj`.
4. Point the server VI at the CSV files in `data/`, set its port to `6123`, and run it.
5. Open `web/index.html` in a browser. The status dot turns green once connected.

### Connecting from another PC

Edit `SERVER_URL` at the top of `web/scheduler.js` to use the IP address of the LabVIEW computer:

```js
const SERVER_URL = "ws://192.168.1.10:6123";
```

Allow inbound connections on that port in the LabVIEW computer's firewall.

## Message protocol

All messages are JSON.

### Browser to LabVIEW

| Command | Example |
| --- | --- |
| Request orders | `{"cmd":"list"}` |
| Create order | `{"cmd":"create","order":{...}}` |
| Update order | `{"cmd":"update","order":{...}}` |
| Load order | `{"cmd":"load","orderNo":"1002"}` |
| Complete order | `{"cmd":"complete","orderNo":"1001"}` |
| Delete order | `{"cmd":"delete","orderNo":"1003"}` |

LabVIEW assigns the order number for new orders.

### LabVIEW to browser

| Type | Example |
| --- | --- |
| Order list | `{"type":"orders","orders":[...],"running":"1001"}` |
| Error | `{"type":"error","msg":"..."}` |
| Info | `{"type":"info","msg":"..."}` |

## Order fields

| Field | Meaning |
| --- | --- |
| `orderNo` | Order number |
| `description` | Product description |
| `fgCode` | Finished good code |
| `created` | Date created (YYYY-MM-DD) |
| `delivery` | Delivery date (YYYY-MM-DD) |
| `orderSize` | Order size in kg |
| `batchSize` | Batch size in kg |
| `type` | Mash, Pellets or Crumbs |
| `recipeVersion` | Recipe version |
| `bin` | Finished product bin |
| `status` | `queued`, `running` or `completed` |
| `completed` | Completion date, for completed orders |

The page treats an order as completed when `status` is `completed`, and takes the running order from `running`.
