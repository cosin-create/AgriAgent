// =========================================================================
// 文件：utils/onenet.js
// 作用：智农云 Agent 与 OneNET 平台的通信核心
// =========================================================================

// 1. 产品 ID (Smart_Vineyard) [cite: 20, 22]
const PRODUCT_ID = '2X8NXVLh3W'; 

// 2. 这里的 Token 是根据你文档中生成的设备级通行证 
const TOKENS = {
  'Ground_Node_01': 'version=2018-10-31&res=products%2F2X8NXVLh3W%2Fdevices%2FGround_Node_01&et=1893427200&method=sha1&sign=tI%2BwHPX0ffWrVi2N3XKJwAzgjCI%3D',
  'Car_Node': 'version=2018-10-31&res=products%2F2X8NXVLh3W%2Fdevices%2FCar_Node&et=1893427200&method=sha1&sign=lxglmZd%2BqfsGf5KPT9Aa55Hdr7A%3D'
};

/**
 * 获取设备最新数据
 */
function getDeviceData(deviceName) {
  return new Promise((resolve, reject) => {
    // 安全校验：防止拼写错误导致找不到 Token
    if (!TOKENS[deviceName]) {
      return reject(`未找到设备 ${deviceName} 的 Token 配置`);
    }

    wx.request({
      url: 'https://iot-api.heclouds.com/thingmodel/query-device-property', 
      method: 'GET',
      data: { 
        product_id: PRODUCT_ID, 
        device_name: deviceName 
      },
      header: { 
        'authorization': TOKENS[deviceName], // 必须小写，对应 OneNET 鉴权头
        'content-type': 'application/json' 
      },
      success: (res) => {
        // OneNET 响应代码 0 代表成功 
        if (res.data && res.data.code === 0) { 
          let parsedData = {};
          
          // 动态解析物模型：自动匹配 temp, humi, soil, disease 等标识符 
          if (res.data.data && Array.isArray(res.data.data)) {
            res.data.data.forEach(item => { 
              parsedData[item.identifier] = item.value;
            });
            resolve(parsedData);
          } else {
            reject('设备暂无在线数据流');
          }
        } else {
          // 捕获权限错误或 ID 错误
          reject(`OneNET 报错: ${res.data.msg || '未知错误'}`); 
        }
      },
      fail: (err) => {
        reject('网络请求失败，请检查是否勾选“不校验域名”');
      }
    });
  });
}

/**
 * 下发控制指令 (如控制水泵 pump 或移动 move) 
 */
function setDeviceProperty(deviceName, properties) {
  return new Promise((resolve, reject) => {
    wx.request({
      url: 'https://iot-api.heclouds.com/thingmodel/set-device-property', 
      method: 'POST',
      data: { 
        product_id: PRODUCT_ID, 
        device_name: deviceName, 
        params: properties 
      },
      header: { 
        'authorization': TOKENS[deviceName], 
        'content-type': 'application/json' 
      },
      success: (res) => {
        if (res.data.code === 0) {
          resolve('指令已送达');
        } else {
          reject('控制失败：' + res.data.msg);
        }
      },
      fail: (err) => reject('网络异常，指令发送失败')
    });
  });
}

module.exports = { 
    getDeviceData, 
    setDeviceProperty 
};