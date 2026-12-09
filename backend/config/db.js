import dns from 'node:dns';
import mongoose from 'mongoose';

// Some routers / ISPs fail SRV lookups (needed by mongodb+srv:// links) inside Node.js.
// Set DNS_SERVERS=8.8.8.8,1.1.1.1 in .env to use public DNS for this app only.
if (process.env.DNS_SERVERS) {
  dns.setServers(process.env.DNS_SERVERS.split(',').map((s) => s.trim()).filter(Boolean));
}

const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGO_URI);
    console.log(`MongoDB Connected: ${conn.connection.host}`);
  } catch (error) {
    console.error(`MongoDB connection error: ${error.message}`);
    process.exit(1);
  }
};

export default connectDB;
