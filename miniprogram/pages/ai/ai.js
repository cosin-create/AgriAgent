// =========================================================================
// 文件：pages/ai/ai.js
// 作用：Agent 智能体问答与大模型诊断页面
// 亮点：页面级热重载(Hot-Reload)、打通物理世界快照、平滑滚动、双向数据绑定
// =========================================================================

const app = getApp();
// 1. 获取云端无服务器（Serverless）数据库引用，用于读取定时研判日报
const db = wx.cloud.database(); 

Page({
  data: {
    sensorData: {},       // 当前环境传感器快照
    dailyReport: "",      // 日报最终建议
    dailyReasoning: "",   // AI 研判的逻辑推演过程（思维链）
    isGenerating: false,  // 全局加载锁，防抖机制防止重复点击
    
    inputValue: "",       // 聊天输入框内容
    chatList: [           // 对话记录列表
      { 
        role: 'ai', 
        content: '您好！我是您的智慧农艺助手。我已同步最新的田间传感器数据，正为您守护葡萄园。',
        reasoning: "" 
      }
    ],
    isChatting: false,    // 对话状态锁
    scrollToId: ""        // 自动滚动定位符，用于长对话时自动滑动到底部
  },

  /**
   * 生命周期函数--监听页面加载
   * 作用：页面首次创建时触发
   */
  onLoad() {
    // 优先从全局状态机（globalData）或物理缓存获取 OneNET 实时数据
    const sensorData = app.globalData.latestSensorData || 
                       wx.getStorageSync('latestSensorData') || 
                       { temp: '28', soil: '1200', humi: '60', disease: '健康扫描中' };
    
    this.setData({ sensorData });

    // 一进入页面，立刻去云数据库提取（比如早上8点定时任务）生成的最新报告
    this.fetchLatestAutoReport();
  },

  /**
   * 【核心优化：页面级热重载 Hot-Reload】
   * 生命周期函数--监听页面显示
   * 作用：解决页面驻留导致数据过期的问题。每次用户从首页切回 AI 页，立刻更新环境快照。
   */
  onShow() {
    const latestData = app.globalData.latestSensorData || wx.getStorageSync('latestSensorData');
    // 确保提取的数据有效，防止空数据覆盖掉正确的状态
    if (latestData && latestData.temp !== undefined) {
      this.setData({ sensorData: latestData });
      console.log("🔄 Agent 引擎：物理环境快照已热更新", latestData);
    }
  },

  /**
   * 数据库操作：从云数据库 daily_reports 集合中获取最新研判记录
   */
  fetchLatestAutoReport() {
    wx.showNavigationBarLoading(); // 在标题栏显示加载圈，提示正在同步
    
    db.collection('daily_reports')
      .orderBy('createTime', 'desc') // 按服务器时间戳倒序排列（取最新）
      .limit(1)                      // 只取最近的一条历史记录
      .get()
      .then(res => {
        if (res.data.length > 0) {
          const lastReport = res.data[0];
          // 找到报告，直接渲染到大屏，体现系统的自动化存档闭环
          this.setData({
            dailyReport: lastReport.report,
            dailyReasoning: lastReport.reasoning || "历史推演逻辑已存档"
          });
          console.log("✅ 成功拉取云端存档的研判报告");
        }
      })
      .catch(err => {
        console.error("云数据库拉取异常：", err);
      })
      .finally(() => {
        wx.hideNavigationBarLoading();
      });
  },

  /**
   * [手动研判] 用户主动触发的即时 AI 全面分析
   */
  generateDailyReport() {
    if (this.data.isGenerating) return; // 触发防抖锁
    
    this.setData({ isGenerating: true, dailyReport: "", dailyReasoning: "" });
    wx.showLoading({ title: 'Agent 多模态诊断中' });

    // 呼叫中枢云函数，执行 DeepSeek-Reasoner 推理编排
    wx.cloud.callFunction({
      name: 'deepseekService',
      data: {
        action: 'report', // 业务分支：生成全面日报
        sensorData: this.data.sensorData
      }
    }).then(res => {
      if (res.result.success) {
        this.setData({
          dailyReport: res.result.answer,
          dailyReasoning: res.result.reasoning
        });
      } else {
        wx.showToast({ title: res.result.error || '研判失败', icon: 'none' });
      }
    }).catch(err => {
      console.error("云端协同异常：", err);
      wx.showToast({ title: '连接边缘大脑超时', icon: 'none' });
    }).finally(() => {
      wx.hideLoading();
      this.setData({ isGenerating: false });
    });
  },

  /**
   * [互动问答] 与 Agent 进行连续农事对话
   */
  sendChatMessage() {
    const text = this.data.inputValue.trim();
    if (!text || this.data.isChatting) return; // 判空处理与防连击

    // 1. 本地 UI 渲染：立刻显示用户的提问
    const newChatList = [...this.data.chatList, { role: 'user', content: text }];
    this.setData({ 
      chatList: newChatList, 
      inputValue: "", 
      isChatting: true, // 锁住输入状态，并展示“思考中”动画
      scrollToId: `msg-${newChatList.length - 1}` // 自动滚动到底部
    });

    // 2. 发起云端调用：附带物理环境快照与提问上下文
    wx.cloud.callFunction({
      name: 'deepseekService',
      data: {
        action: 'chat',
        sensorData: this.data.sensorData,
        query: text
      }
    }).then(res => {
      if (res.result.success) {
        const aiResponse = { 
          role: 'ai', 
          content: res.result.answer, 
          reasoning: res.result.reasoning // 展示 AI 的深度思考链
        };
        
        // 3. 结果合并与滚动
        this.setData({
          chatList: [...this.data.chatList, aiResponse]
        }, () => {
          // 在 wxML 渲染完成后，平滑滚动到 AI 的长回复位置
          this.setData({
            scrollToId: `msg-${this.data.chatList.length - 1}`
          });
        });
      } else {
        wx.showToast({ title: res.result.error || '大模型并发拒绝', icon: 'none' });
      }
    }).catch(err => {
      console.error("云函数调用异常：", err);
      wx.showToast({ title: '网络抖动，请重试', icon: 'none' });
    }).finally(() => {
      this.setData({ isChatting: false }); // 必须解锁
    });
  },
  
  /**
   * 监听输入框键盘输入，实现简单的双向数据绑定
   */
  onInputChange(e) {
    this.setData({ inputValue: e.detail.value });
  }
});