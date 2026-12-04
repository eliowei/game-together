import axios from 'axios'
import { useUserStore } from '@/stores/user'

// baseURL = http://localhost:4000
// axios.post('/user)
// axios.post('/uer/login')
// =====================
// baseURL = x
// axios.post('http://localhost:4000/user')
// axios.post('http://localhost:4000/user/login')

const api = axios.create({
  baseURL: import.meta.env.VITE_API,
  headers: Object.create(null),
})

const apiAuth = axios.create({
  baseURL: import.meta.env.VITE_API,
  headers: Object.create(null),
})

// axios 攔截器
// 1. axios.get() / axios.post()
// 2. interceptors.request(請求設定 => {})
// 3. 送出
// 4. interceptors.response(成功處理, 失敗處理)
// 5. await / .then().catch()
apiAuth.interceptors.request.use((config) => {
  const user = useUserStore()
  config.headers.Authorization = 'Bearer ' + user.token
  return config
})

// 同時多個請求過期時共用同一次換新，否則會互相作廢
let refreshing = null
const refreshToken = (user) =>
  (refreshing ??= apiAuth
    .patch('/user/refresh')
    .then(({ data }) => {
      user.token = data.result
    })
    .finally(() => {
      refreshing = null
    }))

apiAuth.interceptors.response.use(
  (res) => res,
  async (error) => {
    // 判斷失敗有沒有收到回應
    // 沒收到回應時可能是網路問題
    // 有收到才需要處理
    if (error.response) {
      // 是登入過期，而且請求不是舊換新
      if (
        error.response.data.message === 'userTokenExpired' &&
        error.config.url !== '/user/refresh'
      ) {
        const user = useUserStore()
        try {
          // 舊換新並更新 store 的 token
          await refreshToken(user)
          // 修改發生錯誤的請求設定，換成新的 token
          error.config.headers.Authorization = 'Bearer ' + user.token
          // 用新的設定重新傳送一次原本的請求
          return axios(error.config)
        } catch (error) {
          console.log(error)
          // 舊換新錯誤，登出
          user.logout()
        }
      }
      // 回傳原本的錯誤
      return Promise.reject(error)
    }
  },
)

export const useAxios = () => {
  return { api, apiAuth }
}
