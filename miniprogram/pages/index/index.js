// =========================================================================
// 文件：pages/index/index.js
// 作用：智慧葡萄园与控制的“中枢大脑”
// 亮点：具备并发容错、防抖锁、单次渲染优化、全链路状态共享以及 Agent 智能体专家引擎。
// =========================================================================
// 引入封装好的 OneNET 底层通信工具箱（专属快递员）
const OneNetAPI = require('../../utils/onenet.js');

Page({
  // -----------------------------------------------------------------------
  // 【1. 数据中枢区】页面上所有会变动的数据，都在这里集中管理
  // -----------------------------------------------------------------------
  data: {
    // 地面感知站数据 (初始值设为 '--'，避免一打开界面显示 undefined)
    groundData: { 
      temp: '--',         // 实时温度
      humi: '--',         // 实时湿度
      soil: '--',         // 土壤水分
      pumpStatus: false,  // 水泵开关状态 (false=关, true=开)
      autoMode: true      // 自动控制模式 (true=AI接管, false=手动遥控)
    },
    
    // 智能巡检车数据
    carData: { 
      disease: '待检测',  // 翻译后的中文病害名称
      confidence: '0%',  // AI 识别置信度 (格式化为百分比)
      moveStatus: 0      // 小车当前的运动指令状态
    },
    
    // UI 界面展示数据
    expertAdvice: "正在初始化智农大模型...", // 专家建议栏的文字
    statusColor: "#4caf50",                // 报警指示灯的颜色（默认绿色）
    
    // 【架构优化：防抖锁】防止手抖狂点发出几十个网络请求搞死服务器。
    isCommanding: false 
  },

  // -----------------------------------------------------------------------
  // 【2. 生命周期区】页面打开和关闭时自动执行的动作
  // -----------------------------------------------------------------------
  onLoad() {
    // 页面刚打开，立刻主动去云端拉取一次数据
    this.refreshData();
    
    // 设置一个定时器，每隔 10000 毫秒（10秒）自动静默刷新一次
    // 答辩亮点：大屏演示时数据自动跳动，极具科技感。
    this.timer = setInterval(() => this.refreshData(true), 10000); 
  },

  onUnload() {
    // 页面关闭时必须销毁定时器（防止内存泄漏）
    if (this.timer) clearInterval(this.timer);
  },

  // -----------------------------------------------------------------------
  // 【3. 核心获取逻辑】同步云端数据 (空地一体联合拉取 + 全链路状态共享)
  // -----------------------------------------------------------------------
  refreshData(isSilent = false) {
    if (!isSilent) wx.showLoading({ title: '数据同步中' });

    // 【架构优化：高可用并发容错机制】
    // 同时请求“地面站”和“巡检车”。即使小车断网报错（catch），也不影响地面大棚监控。
    Promise.all([
      OneNetAPI.getDeviceData('Ground_Node_01').catch(() => null),
      OneNetAPI.getDeviceData('Car_Node').catch(() => null)
    ]).then(([groundRes, carRes]) => {
      if (!isSilent) wx.hideLoading();

      // --- 数据清洗与安全提取 ---
      // 无论设备是否掉线，都保证有基础的数字类型，防止后续计算报错 NaN
      const temp = groundRes ? (parseFloat(groundRes.temp) || 0) : 0;
      const soil = groundRes ? (parseInt(groundRes.soil) || 0) : 0;
      const humi = groundRes ? (parseFloat(groundRes.humi) || 0) : 0;
      const auto = groundRes ? (groundRes.auto_mode === true || groundRes.auto_mode === 'true') : true;
      const diseaseCode = carRes ? carRes.disease : 0; 

      // ==================================================================
      // 【⭐ 核心修复与亮点：跨页面全链路数据共享机制】
      // 作用：把最新拿到的物理世界数据，实时更新给 AI 专家大模型使用。
      // ==================================================================
      const app = getApp();
      const latestSnapshot = {
        temp: temp,
        humi: humi,
        soil: soil,
        disease: this.parseDisease(diseaseCode)
      };
      
      // 1. 存入内存全局变量（极速读取）
      app.globalData.latestSensorData = latestSnapshot;
      // 2. 存入本地物理缓存（持久化，防止小程序杀后台导致 AI 断连）
      wx.setStorageSync('latestSensorData', latestSnapshot);


      // --- 阶段 A：更新地面站 UI ---
      if (groundRes) {
        // 【计算与渲染分离】调用纯计算函数拿到建议，避免多次 setData 卡顿
        const adviceResult = this.generateAdvice(temp, soil, auto, diseaseCode);

        this.setData({
          'groundData.temp': temp,
          'groundData.soil': soil,
          'groundData.humi': groundRes.humi || '--',
          'groundData.pumpStatus': groundRes.pump === true || groundRes.pump === 'true',
          'groundData.autoMode': auto,
          expertAdvice: adviceResult.text,    // 更新建议文字
          statusColor: adviceResult.color     // 更新报警颜色
        });
      }

      // --- 阶段 B：更新巡检车 UI ---
      if (carRes) {
        this.setData({
          'carData.disease': this.parseDisease(carRes.disease),
          // 小数转百分比展示 (0.85 -> 85.0%)
          'carData.confidence': (parseFloat(carRes.confidence || 0) * 100).toFixed(1) + '%',
          'carData.moveStatus': carRes.move || 0
        });
      } else {
        // 容错处理：小车离线时不报乱码，给出友好提示
        this.setData({ 'carData.disease': '小车已离线/充电中' });
      }
    });
  },

  // -----------------------------------------------------------------------
  // 【4. 核心控制逻辑】模式切换（自动/手动）
  // -----------------------------------------------------------------------
  switchMode(e) {
    if (this.data.isCommanding) return; 
    this.setData({ isCommanding: true }); 

    const targetMode = e.detail.value; 
    OneNetAPI.setDeviceProperty('Ground_Node_01', { auto_mode: targetMode })
      .then(() => {
        wx.showToast({ title: targetMode ? '进入智能模式' : '进入手动模式' });
        this.setData({ 'groundData.autoMode': targetMode }); 
      })
      .finally(() => this.setData({ isCommanding: false })); 
  },

  // -----------------------------------------------------------------------
  // 【5. 核心控制逻辑】强制开关水泵
  // -----------------------------------------------------------------------
  togglePump() {
    if (this.data.isCommanding) return; 
    this.setData({ isCommanding: true }); 

    const target = !this.data.groundData.pumpStatus;
    wx.showLoading({ title: '安全指令下发中' });

    OneNetAPI.setDeviceProperty('Ground_Node_01', { pump: target })
      .then(() => {
        wx.hideLoading();
        wx.showToast({ title: target ? '强制开启灌溉' : '强制关闭灌溉' });
        this.setData({ 'groundData.pumpStatus': target }); 
      })
      .catch(() => {
        wx.hideLoading();
        wx.showToast({ title: '控制失败', icon: 'none' }); 
      })
      .finally(() => this.setData({ isCommanding: false })); 
  },

  // -----------------------------------------------------------------------
  // 【6. 算法逻辑区】Agent 智能体：专家建议决策引擎
  // -----------------------------------------------------------------------
  generateAdvice(temp, soil, auto, disease) {
    if (disease > 0) {
      return { color: "#f44336", text: "🚨 预警：边缘模型检测到病害，建议立即隔离并安排无人车精细化喷药。" };
    }
    
    if (temp > 35 && soil < 1200) {
      const msg = auto ? "🚨 警告：环境极端干旱，边缘控制系统已自动介入开启灌溉！" : "⚠️ 预警：气候极端炎热，请立即手动开启灌溉系统。";
      return { color: "#f44336", text: msg };
    }
    
    if (soil < 1500) {
      return { color: "#ff9800", text: "💧 提醒：土壤水分呈下降趋势，建议持续关注大棚状态。" };
    }
    
    return { color: "#4caf50", text: "✅ 状态：当前各项环境指标优越，系统低功耗静默值守中。" };
  },

  // -----------------------------------------------------------------------
  // 【7. 数据翻译工具】将数字病害代码转成中文
  // -----------------------------------------------------------------------
  parseDisease(code) {
    const map = { 
      0: '健康叶片 (Healthy)', 
      1: '霜霉病 (Downy Mildew)', 
      2: '白粉病 (Powdery Mildew)', 
      3: '细菌性叶斑病 (Bacterial)' 
    };
    return map[code] || '检测中...'; 
  }
});