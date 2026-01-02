#!/usr/bin/env node

/**
 * DANGER: This script will PERMANENTLY DELETE ALL DATA in your Firestore database.
 *
 * Usage:
 *   node scripts/erase-firestore.js
 *
 * You will be prompted for confirmation before deletion.
 */

const { getFirestore } = require("./firebaseAdmin");
const readline = require("readline");

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

function askQuestion(question) {
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      resolve(answer);
    });
  });
}

async function deleteCollection(db, collectionPath, batchSize = 100) {
  const collectionRef = db.collection(collectionPath);
  const query = collectionRef.limit(batchSize);

  return new Promise((resolve, reject) => {
    deleteQueryBatch(db, query, resolve).catch(reject);
  });
}

async function deleteQueryBatch(db, query, resolve) {
  const snapshot = await query.get();

  const batchSize = snapshot.size;
  if (batchSize === 0) {
    // When there are no documents left, we are done
    resolve();
    return;
  }

  // Delete documents in a batch
  const batch = db.batch();
  snapshot.docs.forEach((doc) => {
    batch.delete(doc.ref);
  });
  await batch.commit();

  // Recurse on the next process tick, to avoid exploding the stack.
  process.nextTick(() => {
    deleteQueryBatch(db, query, resolve);
  });
}

async function listAllCollections(db) {
  const collections = await db.listCollections();
  return collections.map((col) => col.id);
}

async function eraseFirestore() {
  console.log("\n⚠️  WARNING: DESTRUCTIVE OPERATION ⚠️\n");
  console.log("This script will PERMANENTLY DELETE ALL DATA in your Firestore database.");
  console.log("This action CANNOT be undone.\n");

  const confirmation1 = await askQuestion(
    "Are you absolutely sure you want to continue? (yes/no): "
  );

  if (confirmation1.toLowerCase() !== "yes") {
    console.log("❌ Operation cancelled.");
    rl.close();
    process.exit(0);
  }

  const confirmation2 = await askQuestion(
    "\n⚠️  Last chance! Type 'DELETE EVERYTHING' to confirm: "
  );

  if (confirmation2 !== "DELETE EVERYTHING") {
    console.log("❌ Operation cancelled.");
    rl.close();
    process.exit(0);
  }

  rl.close();

  console.log("\n🔥 Starting deletion process...\n");

  try {
    const db = getFirestore();

    // Get all collections
    const collections = await listAllCollections(db);
    console.log(`Found ${collections.length} collections:\n`);
    collections.forEach((col) => console.log(`  - ${col}`));
    console.log("");

    // Delete each collection
    for (const collectionName of collections) {
      console.log(`🗑️  Deleting collection: ${collectionName}...`);
      await deleteCollection(db, collectionName);
      console.log(`✅ Deleted: ${collectionName}`);
    }

    console.log("\n✅ All collections deleted successfully!");
    console.log("🔥 Firestore database has been completely erased.\n");
    process.exit(0);
  } catch (error) {
    console.error("\n❌ Error erasing Firestore:", error.message);
    console.error(error);
    process.exit(1);
  }
}

eraseFirestore();
