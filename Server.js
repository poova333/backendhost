
const express = require("express");
const mongoose = require("mongoose");
const multer = require("multer");
const cors = require("cors");
const fs = require("fs");
const path = require("path");
const bcrypt = require("bcryptjs");

const app = express();
app.use(cors());
app.use(express.json());
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));


["uploads", "uploads/newblogs"].forEach((dir) => {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir);
});

// =======================
// DATABASE CONNECTION
// =======================
mongoose
  .connect("mongodb://localhost:27017/realestate22")
  .then(() => console.log("MongoDB Connected"))
  .catch((err) => console.log(" DB Error:", err));

/*--------------------------------------user-----------------------------------------------*/
const User = mongoose.model(
  "User",
  new mongoose.Schema({
    name: String,
    email: { type: String, unique: true },
    password: String,
  })
);


const Customer = mongoose.model(
  "Customer",
  new mongoose.Schema({
    name: String,
    email: { type: String, unique: true },
    password: String,
    phone: String,
  })
);


app.post("/new/customer", async (req, res) => {
  try {
    const { name, email, password } = req.body;

    const existing = await Customer.findOne({ email });
    if (existing) return res.status(400).json({ message: "Email already exists" });

    const customer = await Customer.create({ name, email, password });

    res.json({
      success: true,
      customer,
      message: "Signup successful"
    });
  } catch {
    res.status(500).json({ message: "Server error" });
  }
});


app.post("/login/customer", async (req, res) => {
  try {
    const { email, password } = req.body;

    const customer = await Customer.findOne({ email });
    if (!customer) return res.status(400).json({ message: "Invalid email" });

    if (customer.password !== password)
      return res.status(400).json({ message: "Incorrect password" });

    res.json({
      success: true,
      customer,
      message: "Login success"
    });
  } catch {
    res.status(500).json({ message: "Server error" });
  }
});


// Get All Customers
app.get("/new/customer", async (_, res) => {
  res.json(await Customer.find());
});

app.get("/customer/list", async (req, res) => {
  try {
    const customers = await Customer.find();
    res.json({
      success: true,
      customers
    });
  } catch {
    res.status(500).json({ message: "Server error" });
  }
});

app.get("/new/customer/:id", async (req, res) => {
  res.json(await Customer.findById(req.params.id));
});

// Delete Customer
app.delete("/new/customer/:id", async (req, res) => {
  await Customer.findByIdAndDelete(req.params.id);
  res.json({ message: "Customer Deleted" });
});

/*--------------------------------------Property-----------------------------------------------*/
const PropertySchema = new mongoose.Schema({
  title: String,
  type: String,
  price: String,
  location: String,
  beds: Number,
  baths: Number,
  area: Number,
  featured: Boolean,
  description: String,
  features: String,
  image: String,           
  smallImages: [String],   
});

const Property = mongoose.model("Property", PropertySchema);

// ---------------------------------------------
// MULTER (ONE TIME ONLY)
// ---------------------------------------------
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, "uploads/"),
  filename: (req, file, cb) => cb(null, Date.now() + "-" + file.originalname),
});

const upload = multer({ storage });
// =======================
app.post(
  "/api/properties",
  upload.fields([
    { name: "image", maxCount: 1 },          
    { name: "smallImages", maxCount: 4 },    
  ]),
  async (req, res) => {
    try {
      const {
        title,
        location,
        price,
        area,
        beds,
        baths,
        type,
        description,
        features,
        featured,
      } = req.body;

      const image = req.files.image?.[0]?.filename || null;
      const smallImages = req.files.smallImages
        ? req.files.smallImages.map((f) => f.filename)
        : [];

      const property = new Property({
        title,
        location,
        price,
        area,
        beds: Number(beds),
        baths: Number(baths),
        type,
        description,
        features,
        featured: featured === "true",
        image,
        smallImages,
      });

      await property.save();
      res.json({ success: true, property });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "Failed to add property" });
    }
  }
);


app.get("/api/properties", async (req, res) => {
  const properties = await Property.find();
  res.json(properties);
});

app.get("/api/properties/:id", async (req, res) => {
  try {
    const property = await Property.findById(req.params.id);
    if (!property) return res.status(404).json({ error: "Not Found" });
    res.json(property);
  } catch (err) {
    res.status(500).json({ error: "Server Error" });
  }
});


app.delete("/api/properties/:id", async (req, res) => {
  await Property.findByIdAndDelete(req.params.id);
  res.json({ message: "Property deleted" });
});

app.put(
  "/api/properties/:id",
  upload.fields([{ name: "image" }, { name: "smallImages" }]),
  async (req, res) => {
    try {
      const property = await Property.findById(req.params.id);
      if (!property) return res.status(404).json({ message: "Property Not Found" });

      const body = req.body;

      // Main image update
      if (req.files.image) {
        property.image = req.files.image[0].filename;
      }

      // Merge old + new small images
      let newSmallImages = body.existingSmallImages
        ? Array.isArray(body.existingSmallImages)
          ? body.existingSmallImages
          : [body.existingSmallImages]
        : [];

      if (req.files.smallImages) {
        newSmallImages.push(...req.files.smallImages.map((f) => f.filename));
      }

      // Update fields
      property.title = body.title;
      property.location = body.location;
      property.price = body.price;
      property.area = body.area;
      property.beds = body.beds;
      property.baths = body.baths;
      property.type = body.type;
      property.featured = body.featured === "true";
      property.smallImages = newSmallImages;

      await property.save();
      res.json({ message: "Property Updated", property });
    } catch (err) {
      res.status(500).json({ error: "Update Failed" });
    }
  }
);



// =======================
// BLOG SCHEMA/--------------------------------------Blog-----------------------------------------------/
// =======================
const Blog = mongoose.model(
  "Blog",
  new mongoose.Schema({
    blogName: String,
    description: String,
    blogType: String,
    images: [String],
    status: { type: String, default: "enabled" },
  })
);

// BLOG UPLOAD
const blogUpload = multer({
  storage: multer.diskStorage({
    destination: (_, __, cb) => cb(null, "uploads/newblogs/"),
    filename: (_, file, cb) =>
      cb(null, Date.now() + "-" + file.originalname),
  }),
});

// Create Blog
app.post("/api/blogs", blogUpload.array("images"), async (req, res) => {
  const images = req.files.map((f) => f.filename);

  const blog = await new Blog({
    blogName: req.body.blogName,
    description: req.body.description,
    blogType: req.body.blogType,
    images,
  }).save();

  res.json({ message: "Blog created", blog });
});
app.delete("/blogs/:id", async (req, res) => {
  try {
    const blog = await Blog.findByIdAndDelete(req.params.id);

    if (!blog) {
      return res.status(404).json({ message: "Blog not found" });
    }

    res.status(200).json({ message: "Blog deleted successfully" });
  } catch (err) {
    console.error("Delete error:", err);
    res.status(500).json({ message: "Server error" });
  }
});



// Get Blogs
app.get("/api/blogs", async (_, res) => res.json(await Blog.find()));

/*--------------------------------------Payment-----------------------------------------------*/
const paymentSchema = new mongoose.Schema({
  fullname: String,
  phone: String,
  address: String,
  pincode: String,
  paymentMethod: String,
  paymentInfo: Object,
  property: Object,
  subtotal: Number,
  gst: Number,
  finalTotal: Number,
  date: String,
});

const Payment = mongoose.model("payments", paymentSchema);

// CREATE PAYMENT
app.post("/api/payment", async (req, res) => {
  const newPayment = new Payment(req.body);
  await newPayment.save();
  res.json({ message: "Payment Saved", bookingId: newPayment._id });
});

// GET ALL PAYMENTS
app.get("/api/payment", async (_, res) =>
  res.json(await Payment.find())
);

// GET PAYMENT BY ID
app.get("/api/payment/:id", async (req, res) =>
  res.json(await Payment.findById(req.params.id))
);

// DELETE PAYMENT
app.delete("/api/payment/:id", async (req, res) => {
  await Payment.findByIdAndDelete(req.params.id);
  res.json({ message: "Payment Deleted" });
});


app.listen(5000, () => console.log("🚀 Server running on port 5000"));
