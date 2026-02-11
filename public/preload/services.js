const fs = require('fs');
const path = require('path');
const os = require('os');
const http = require('http');
const https = require('https');
const url = require('url');

function request(method, requestUrl, headers = {}, data = null, isBinary = false) {
  return new Promise((resolve, reject) => {
    let parsedUrl;
    try {
        parsedUrl = url.parse(requestUrl);
        if (!parsedUrl.protocol) {
            // 如果没有提供协议，默认为 https
            requestUrl = 'https://' + requestUrl;
            parsedUrl = url.parse(requestUrl);
        }
    } catch (e) {
        return reject(new Error(`无效的 URL: ${requestUrl}`));
    }

    const lib = parsedUrl.protocol === 'https:' ? https : http;
    
    const options = {
      hostname: parsedUrl.hostname,
      port: parsedUrl.port || (parsedUrl.protocol === 'https:' ? 443 : 80),
      path: parsedUrl.path || '/',
      method: method,
      headers: headers,
      timeout: 10000 // 10秒超时
    };

    const req = lib.request(options, (res) => {
      const chunks = [];
      res.on('data', (chunk) => chunks.push(chunk));
      res.on('end', () => {
        const buffer = Buffer.concat(chunks);
        const body = buffer.toString();
        
        if (res.statusCode >= 200 && res.statusCode < 300) {
          try {
            const json = JSON.parse(body);
            resolve(json);
          } catch (e) {
            resolve(body);
          }
        } else {
          reject(new Error(`请求失败，状态码 ${res.statusCode}: ${body}`));
        }
      });
    });

    req.on('error', (e) => {
        reject(e);
    });
    
    req.on('timeout', () => {
        req.destroy();
        reject(new Error('请求超时'));
    });

    if (data) {
      if (isBinary) {
        req.write(data);
      } else {
        req.write(JSON.stringify(data));
      }
    }
    req.end();
  });
}

function getMimeType(filename) {
    const ext = path.extname(filename).toLowerCase();
    const map = {
        '.png': 'image/png',
        '.jpg': 'image/jpeg',
        '.jpeg': 'image/jpeg',
        '.gif': 'image/gif',
        '.webp': 'image/webp',
        '.svg': 'image/svg+xml',
        '.mp4': 'video/mp4',
        '.mov': 'video/quicktime',
        '.mp3': 'audio/mpeg',
        '.wav': 'audio/wav',
        '.pdf': 'application/pdf',
        '.txt': 'text/plain',
        '.md': 'text/markdown'
    };
    return map[ext] || 'application/octet-stream';
}

window.services = {
  // 读取文件
  readFile(file) {
    return fs.readFileSync(file, { encoding: 'utf-8' });
  },

  // 保存 base64 为临时文件
  saveTempFile(base64Data, filename) {
    const tempDir = os.tmpdir();
    if (!filename) {
        filename = `memos_paste_${Date.now()}.png`;
    }
    const filePath = path.join(tempDir, filename);
    // 如果存在头信息则移除
    const base64Image = base64Data.split(';base64,').pop();
    fs.writeFileSync(filePath, base64Image, { encoding: 'base64' });
    return filePath;
  },
  
  // Memos 接口
  async checkAuth(apiUrl, token) {
    let baseUrl = apiUrl.replace(/\/$/, '');
    if (!/^https?:\/\//i.test(baseUrl)) {
        baseUrl = 'https://' + baseUrl;
    }
    const requestUrl = `${baseUrl}/api/v1/memos?limit=1`;
    const headers = {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    };
    return request('GET', requestUrl, headers);
  },

  async postMemo(apiUrl, token, content, visibility = 'PRIVATE', resourceIdList = []) {
    let baseUrl = apiUrl.replace(/\/$/, '');
    if (!/^https?:\/\//i.test(baseUrl)) {
        baseUrl = 'https://' + baseUrl;
    }
    const requestUrl = `${baseUrl}/api/v1/memos`;
    const headers = {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    };
    
    const body = {
      content,
      visibility
    };

    if (resourceIdList && resourceIdList.length > 0) {
        // resourceIdList 实际上是上传文件后返回的对象列表
        // 尝试将其映射为附件所需的最小对象，这里传递 name 字段
        body.attachments = resourceIdList.map(r => ({ name: r.name }));
    }
    
    return request('POST', requestUrl, headers, body);
  },
  
  async uploadFile(apiUrl, token, filePath) {
    let baseUrl = apiUrl.replace(/\/$/, '');
    if (!/^https?:\/\//i.test(baseUrl)) {
        baseUrl = 'https://' + baseUrl;
    }
    const requestUrl = `${baseUrl}/api/v1/attachments`;
    
    const filename = path.basename(filePath);
    const fileContent = fs.readFileSync(filePath);
    const base64Content = fileContent.toString('base64');
    
    const body = {
        filename: filename,
        type: getMimeType(filename),
        content: base64Content
    };
    
    const headers = {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    };
    
    return request('POST', requestUrl, headers, body);
  }
};
