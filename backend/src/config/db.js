import dns from 'dns';
import mongoose from 'mongoose';

export const connectDB = async () => {
  const uri = process.env.MONGO_URI;
  const options = {
    serverSelectionTimeoutMS: 8000,
  };

  try {
    const conn = await mongoose.connect(uri, options);
    console.log(`[Database] MongoDB Connected: ${conn.connection.host}`);
  } catch (error) {
    // On Windows / some ISP routers, Node's c-ares SRV lookup fails with querySrv ECONNREFUSED.
    // Automatically fall back to public DNS resolvers (Google & Cloudflare) for mongodb+srv:// URIs.
    if (
      uri?.startsWith('mongodb+srv://') &&
      /querySrv|ECONNREFUSED|ESERVFAIL|ENOTFOUND/i.test(error.message)
    ) {
      try {
        console.warn(
          '[Database Notice] Local DNS refused MongoDB SRV lookup; retrying with 8.8.8.8 / 1.1.1.1...'
        );
        dns.setServers(['8.8.8.8', '1.1.1.1']);
        const conn = await mongoose.connect(uri, options);
        console.log(`[Database] MongoDB Connected: ${conn.connection.host}`);
        return;
      } catch (retryError) {
        console.error(`[Database Error] Could not connect to MongoDB: ${retryError.message}`);
        console.warn(
          '[Database Notice] Server will continue running, but DB queries will fail until MongoDB is connected.'
        );
        return;
      }
    }

    console.error(`[Database Error] Could not connect to MongoDB: ${error.message}`);
    console.warn(
      '[Database Notice] Server will continue running, but DB queries will fail until MongoDB is connected.'
    );
  }
};
