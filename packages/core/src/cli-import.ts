import { openDb, defaultDbPath } from './db';
import { importRosterFromXlsx } from './importer';
import { listPeople } from './people';

function main(): void {
  const args = process.argv.slice(2).filter((a) => a !== '--');
  const xlsxPath = args.find((a) => !a.startsWith('--'));
  const sheetArg = args.find((a) => a.startsWith('--sheet='));
  if (!xlsxPath) {
    console.error('Usage: socialater-import <roster.xlsx> [--sheet=Список поздравляемых]');
    process.exit(1);
  }
  const dbPath = defaultDbPath();
  const db = openDb(dbPath);
  const sheet = sheetArg ? sheetArg.slice('--sheet='.length) : undefined;
  const res = importRosterFromXlsx(db, xlsxPath, sheet);
  console.log(`DB: ${dbPath}`);
  console.log('Import:', JSON.stringify(res));
  console.log('People in DB:', listPeople(db).length);
  db.close();
}

main();
