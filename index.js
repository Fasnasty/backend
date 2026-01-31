const express = require('express');
const cors = require('cors');
const admin = require('firebase-admin');
const { Parser } = require('json2csv');

const app = express();

// 讓你的前端 React (通常是 port 5173) 可以跨網域呼叫這個後端
app.use(cors());
app.use(express.json());

// --- 1. Firebase Admin 初始化 ---
// 這裡的路徑要對應你下載的金鑰檔案名稱
const serviceAccount = require("./serviceAccountKey.json");

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount)
});

const db = admin.firestore();

// --- 2. 測試用的根目錄路由 ---
app.get('/', (req, res) => {
  res.send('VTC Hardware 後端伺服器運行中！');
});

// --- 3. 匯出 CSV 的 API ---
app.get('/api/export-orders', async (req, res) => {
  try {
    console.log("正在生成報表...");
    
    // 從 Firestore 的 orders 集合抓取資料
    const snapshot = await db.collection('orders').orderBy('createdAt', 'desc').get();
    
    if (snapshot.empty) {
      return res.status(404).send('沒有找到任何訂單資料。');
    }

    const orders = [];
    snapshot.forEach(doc => {
      const data = doc.data();
      orders.push({
        訂單編號: doc.id,
        客戶郵件: data.userEmail || '無',
        總金額: data.totalAmount || 0,
        狀態: data.status || '處理中',
        下單時間: data.createdAt ? data.createdAt.toDate().toLocaleString() : '未知'
      });
    });

    // 將 JSON 轉為 CSV
    const json2csvParser = new Parser();
    const csv = json2csvParser.parse(orders);

    // 設定瀏覽器下載標頭
    res.header('Content-Type', 'text/csv; charset=utf-8');
    res.attachment(`orders-report-${Date.now()}.csv`);
    
    // 加入 BOM (Byte Order Mark) 確保 Excel 開啟中文不亂碼
    return res.send('\uFEFF' + csv);

  } catch (error) {
    console.error("匯出錯誤:", error);
    res.status(500).send("伺服器內部錯誤，無法生成報表。");
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`後端伺服器已啟動：http://localhost:${PORT}`);
});