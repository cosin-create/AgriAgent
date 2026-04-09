// app.js
App({
  onLaunch: function () {
    // 1. 设置全局变量（就像一个公用的储物柜）
    this.globalData = {
      // 【必须填写】请在双引号内填入你从云开发控制台复制的环境 ID
      env: "cloud1-1gz386766a82f2c3", 
      // 用来存放最新的传感器数据，方便首页和AI页互相读取
      latestSensorData: {
        temp: 0,
        humi: 0,
        soil: 0,
        disease: "正在初始化..."
      }
    };

    // 2. 初始化云开发环境
    if (!wx.cloud) {
      console.error("请使用 2.2.3 或以上的基础库以使用云能力");
    } else {
      wx.cloud.init({
        // 直接引用上面 globalData 里的环境 ID
        env: this.globalData.env,
        // 记录用户访问日志，方便调试
        traceUser: true,
      });
      console.log("✅ 智农云 Agent：云开发环境初始化成功！");
    }
  },

  // 定义一个全局变量供其他页面访问
  globalData: {}
});