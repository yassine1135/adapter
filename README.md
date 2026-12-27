# StockAlert · Reorder automation

A browser-based inventory demo for a coffee shop. Record a sale or delivery to update stock, flag shortages and regenerate one order draft per supplier.

![Sample inventory with two suppliers](preview.png)

## Try the demo

Open index.html in a modern browser. For consistent browser storage, serve this directory with `python3 -m http.server 8080 --bind 127.0.0.1` and open http://127.0.0.1:8080.

1. Sell 22 units of House blend. Stock drops from 32 to the threshold of 10.
2. Review the Atlas Roasters draft. It now includes 40 units to reach the target of 50.
3. Receive one unit. House blend leaves the queue because 11 exceeds the threshold. The other products remain.
4. Check Activity log and export the inventory as CSV.

## Implementation

Stock is a whole unit count. The dashboard separates zero stock from positive stock at or below the threshold. Each update derives the queue from current quantities, grouped by the exact supplier name. An open draft represents the current shortfall. Purchase orders in transit are outside this prototype.

Run `node --test` with Node 22+ to test the inventory rules. Run `node build.js` to package the HTML, CSS and scripts in StockAlert.html without external dependencies.

## Scope

Single user and single active tab. Inventory and the latest 200 changes live in localStorage. Clearing browser data resets the demo. Alerts appear inside the dashboard after manual entries. No POS connection, background monitoring, supplier emails or automatic purchases.
