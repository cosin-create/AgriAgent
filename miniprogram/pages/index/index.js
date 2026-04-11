// miniprogram/pages/index/index.js
Page({
  data: {
    // 预设 UI 数据（当后端无数据或获取失败时显示这些）
    userInfo: {
      name: 'Alice',
      greeting: '早上好'
    },
    weather: {
      status: '晴朗',
      temp: '26°C',
      location: '一号温室'
    },
    environment: {
      temperature: '24.5',
      humidity: '62',
      light: '850',
      soil: '45'
    },
    alerts: [
      { id: 1, title: '二号大棚湿度偏低', time: '10分钟前', type: 'warning' },
      { id: 2, title: '营养液添加任务完成', time: '1小时前', type: 'success' }
    ],
    currentTab: 'home' // 控制底部导航高亮
  },

  onLoad() {
    this.fetchDashboardData();
  },

  // 核心：获取后端数据并与预设数据合并
  async fetchDashboardData() {
    wx.showNavigationBarLoading();
    try {
      // 假设你的数据存储在云数据库的 'dashboard_data' 集合中
      // 如果你使用的是云函数 deepseekService，请替换为 wx.cloud.callFunction
      const db = wx.cloud.database();
      const res = await db.collection('dashboard_data').doc('current_status').get();
      
      if (res.data) {
        // 使用 ES6 展开运算符合并数据，如果后端缺少某个字段，则保留 data 中的默认值
        this.setData({
          environment: { ...this.data.environment, ...res.data.environment },
          weather: { ...this.data.weather, ...res.data.weather },
          alerts: res.data.alerts || this.data.alerts
        });
      }
    } catch (error) {
      console.warn('获取后端数据失败，使用 UI 默认占位数据', error);
      // 失败时不需要做任何 setData，页面会自动显示预设的漂亮 UI
    } finally {
      wx.hideNavigationBarLoading();
      wx.stopPullDownRefresh(); // 如果有下拉刷新，停止它
    }
  },

  // 下拉刷新事件
  onPullDownRefresh() {
    this.fetchDashboardData();
  },

  // 底部导航切换逻辑
  switchTab(e) {
    const tab = e.currentTarget.dataset.tab;
    this.setData({ currentTab: tab });
    
    // 如果是真正的多页面结构，这里应该使用 wx.switchTab 或 wx.redirectTo
    if(tab === 'ai') {
      wx.navigateTo({ url: '/pages/ai/ai' });
    }
  }
});