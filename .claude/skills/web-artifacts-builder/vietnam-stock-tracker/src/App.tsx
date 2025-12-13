import { useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Calendar } from '@/components/ui/calendar'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { CalendarIcon, Download, Copy, Loader2 } from 'lucide-react'
import { format } from 'date-fns'
import { vi } from 'date-fns/locale'
import * as XLSX from 'xlsx'

interface StockData {
  symbol: string
  prices: { [date: string]: number | null }
}

function App() {
  const [symbols, setSymbols] = useState('')
  const [selectedDate, setSelectedDate] = useState<Date>(new Date())
  const [stockData, setStockData] = useState<StockData[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  // Hàm lấy dữ liệu giá cổ phiếu từ API
  const fetchStockData = async () => {
    const symbolList = symbols
      .split(/[\n,;]/)
      .map(s => s.trim().toUpperCase())
      .filter(s => s.length > 0)

    if (symbolList.length === 0) {
      setError('Vui lòng nhập ít nhất một mã cổ phiếu')
      return
    }

    setLoading(true)
    setError('')
    setStockData([])

    try {
      const endDate = selectedDate
      const startDate = new Date(selectedDate)
      // Lấy khoảng 20 ngày để đảm bảo có đủ 10 ngày giao dịch
      startDate.setDate(startDate.getDate() - 20)

      const results: StockData[] = []

      // Lấy dữ liệu cho từng mã cổ phiếu
      for (const symbol of symbolList) {
        try {
          // Sử dụng API từ VND Direct
          const response = await fetch(
            `https://api-finfo.vndirect.com.vn/v4/stock_prices?sort=date&q=code:${symbol}~date:gte:${format(startDate, 'yyyy-MM-dd')}~date:lte:${format(endDate, 'yyyy-MM-dd')}&size=10`,
            {
              headers: {
                'Accept': 'application/json'
              }
            }
          )

          let priceData: { [date: string]: number | null } = {}

          if (response.ok) {
            const data = await response.json()

            // Lấy 10 ngày giao dịch gần nhất
            const stockPrices = data.data || []

            stockPrices.forEach((item: any) => {
              if (item.date && item.close !== null) {
                const date = new Date(item.date)
                const dateKey = format(date, 'dd/MM/yyyy')
                priceData[dateKey] = item.close
              }
            })
          } else {
            console.error(`API error for ${symbol}:`, response.status)
          }

          results.push({
            symbol,
            prices: priceData
          })
        } catch (symbolError) {
          console.error(`Lỗi với mã ${symbol}:`, symbolError)
          results.push({
            symbol,
            prices: {}
          })
        }

        // Delay nhỏ giữa các request để tránh rate limit
        await new Promise(resolve => setTimeout(resolve, 200))
      }

      if (results.every(r => Object.keys(r.prices).length === 0)) {
        setError('Không thể lấy dữ liệu từ API. Vui lòng thử lại sau.')
      }

      setStockData(results)
    } catch (err) {
      setError('Có lỗi xảy ra khi lấy dữ liệu. Vui lòng thử lại.')
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  // Tạo danh sách các cột ngày
  const getDateColumns = () => {
    if (stockData.length === 0) return []
    const dates = Object.keys(stockData[0].prices).sort((a, b) => {
      const [dayA, monthA, yearA] = a.split('/').map(Number)
      const [dayB, monthB, yearB] = b.split('/').map(Number)
      const dateA = new Date(yearA, monthA - 1, dayA)
      const dateB = new Date(yearB, monthB - 1, dayB)
      return dateB.getTime() - dateA.getTime()
    })
    return dates
  }

  // Copy bảng vào clipboard
  const copyToClipboard = () => {
    const dates = getDateColumns()
    let text = 'Mã CP\t' + dates.join('\t') + '\n'

    stockData.forEach(stock => {
      text += stock.symbol + '\t'
      text += dates.map(date => {
        const price = stock.prices[date]
        return price !== null ? price.toLocaleString('vi-VN') : '-'
      }).join('\t')
      text += '\n'
    })

    navigator.clipboard.writeText(text)
    alert('Đã copy dữ liệu vào clipboard!')
  }

  // Export sang Excel
  const exportToExcel = () => {
    const dates = getDateColumns()

    // Tạo data cho Excel
    const excelData = stockData.map(stock => {
      const row: any = { 'Mã CP': stock.symbol }
      dates.forEach(date => {
        row[date] = stock.prices[date] !== null ? stock.prices[date] : '-'
      })
      return row
    })

    // Tạo workbook và worksheet
    const ws = XLSX.utils.json_to_sheet(excelData)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Stock Prices')

    // Tải file
    const fileName = `stock_prices_${format(selectedDate, 'yyyy-MM-dd')}.xlsx`
    XLSX.writeFile(wb, fileName)
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 p-4 md:p-8">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="text-center space-y-2">
          <h1 className="text-4xl font-bold text-slate-800">
            Tra cứu Giá Cổ Phiếu TTCK Việt Nam
          </h1>
          <p className="text-slate-600">
            Xem giá đóng cửa 10 ngày giao dịch gần nhất cho các mã cổ phiếu
          </p>
        </div>

        <Card className="shadow-lg">
          <CardHeader>
            <CardTitle>Nhập thông tin</CardTitle>
            <CardDescription>
              Nhập danh sách mã cổ phiếu và chọn ngày để tra cứu
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="symbols">Danh sách mã cổ phiếu</Label>
                <Textarea
                  id="symbols"
                  placeholder="Nhập mã cổ phiếu (mỗi mã một dòng hoặc ngăn cách bởi dấu phẩy)&#x0A;Ví dụ: VNM, VIC, VHM"
                  value={symbols}
                  onChange={(e) => setSymbols(e.target.value)}
                  className="min-h-[120px] font-mono"
                />
              </div>

              <div className="space-y-2">
                <Label>Ngày kết thúc (T)</Label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      className="w-full justify-start text-left font-normal"
                    >
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {selectedDate ? (
                        format(selectedDate, 'dd/MM/yyyy', { locale: vi })
                      ) : (
                        <span>Chọn ngày</span>
                      )}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={selectedDate}
                      onSelect={(date) => date && setSelectedDate(date)}
                      locale={vi}
                      disabled={(date) => date > new Date()}
                    />
                  </PopoverContent>
                </Popover>
                <p className="text-sm text-slate-500">
                  Sẽ lấy 10 ngày giao dịch gần nhất (không tính T7, CN)
                </p>
              </div>
            </div>

            {error && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-md text-red-700 text-sm">
                {error}
              </div>
            )}

            <Button
              onClick={fetchStockData}
              disabled={loading}
              className="w-full bg-blue-600 hover:bg-blue-700"
            >
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Đang tải dữ liệu...
                </>
              ) : (
                'Tra cứu giá'
              )}
            </Button>
          </CardContent>
        </Card>

        {stockData.length > 0 && (
          <Card className="shadow-lg">
            <CardHeader>
              <div className="flex justify-between items-center flex-wrap gap-4">
                <div>
                  <CardTitle>Kết quả tra cứu</CardTitle>
                  <CardDescription>
                    Giá đóng cửa của {stockData.length} mã cổ phiếu
                  </CardDescription>
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    onClick={copyToClipboard}
                    className="gap-2"
                  >
                    <Copy className="h-4 w-4" />
                    Copy
                  </Button>
                  <Button
                    variant="outline"
                    onClick={exportToExcel}
                    className="gap-2"
                  >
                    <Download className="h-4 w-4" />
                    Export Excel
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="font-bold sticky left-0 bg-white z-10">
                        Mã CP
                      </TableHead>
                      {getDateColumns().map((date, idx) => (
                        <TableHead key={date} className="text-right font-bold min-w-[100px]">
                          {date}
                          <div className="text-xs font-normal text-slate-500">
                            T-{getDateColumns().length - 1 - idx}
                          </div>
                        </TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {stockData.map((stock) => (
                      <TableRow key={stock.symbol}>
                        <TableCell className="font-bold sticky left-0 bg-white">
                          {stock.symbol}
                        </TableCell>
                        {getDateColumns().map(date => (
                          <TableCell key={date} className="text-right">
                            {stock.prices[date] !== null ? (
                              <span className="font-mono">
                                {stock.prices[date]?.toLocaleString('vi-VN')}
                              </span>
                            ) : (
                              <span className="text-slate-400">-</span>
                            )}
                          </TableCell>
                        ))}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        )}

        <div className="text-center text-sm text-slate-500">
          <p>Dữ liệu được lấy từ API công khai của VND Direct (api-finfo.vndirect.com.vn)</p>
          <p className="mt-1">
            Lưu ý: Dữ liệu chỉ mang tính chất tham khảo.
            Vui lòng kiểm tra trên các sàn giao dịch chính thức để có thông tin chính xác nhất.
          </p>
        </div>
      </div>
    </div>
  )
}

export default App
