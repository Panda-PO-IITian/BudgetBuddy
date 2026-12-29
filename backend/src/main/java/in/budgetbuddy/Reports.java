package in.budgetbuddy;

import java.io.*;
import java.math.BigDecimal;
import java.util.*;
import java.util.List;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.apache.poi.ss.usermodel.*;
import org.apache.pdfbox.pdmodel.*;
import org.apache.pdfbox.pdmodel.font.PDType0Font;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import static in.budgetbuddy.Insights.*;

final class Reports {
    private static String account(Ledger.Entry e){
        return e.accountName()+(e.destinationName()==null?"":" → "+e.destinationName());
    }
    private static Object[] totals(String label,Summary s){
        return new Object[]{label,s.income(),s.expenses(),s.refunds(),s.net(),s.savings(),s.reversed()};
    }
    private static final String[] HEAD={"Period","Income","Gross spend","Refunds","Net spend","Savings","Reversals"};
    static byte[] xlsx(Report r)throws IOException{
        try(var book=new XSSFWorkbook();var out=new ByteArrayOutputStream()){
            var header=book.createCellStyle();var font=book.createFont();
            font.setBold(true);font.setColor(IndexedColors.WHITE.getIndex());header.setFont(font);
            header.setFillForegroundColor(IndexedColors.DARK_TEAL.getIndex());header.setFillPattern(FillPatternType.SOLID_FOREGROUND);
            var money=book.createCellStyle();
            money.setDataFormat(book.createDataFormat().getFormat("\"₹\"#,##0.00;[Red]-\"₹\"#,##0.00"));
            var overview=book.createSheet("Summary");
            table(overview,header,money,(Object[])HEAD);
            table(overview,header,money,totals("Total "+r.period(),r.totals()));
            for(var m:r.months())table(overview,header,money,totals(m.period(),m.totals()));
            table(overview,header,money,"As of",r.asOf().toString(),"INR");
            var categories=book.createSheet("Categories");
            table(categories,header,money,"Category","Net spend");
            r.totals().categories().forEach((k,v)->table(categories,header,money,k,v));
            var entries=book.createSheet("Activity");
            table(entries,header,money,"Date","Type","Account","Category","Account change","Status","Description","Reversal reason","Entry ID","Refund of","Replaces");
            for(var e:r.entries())table(entries,header,money,e.postedOn(),e.kind(),account(e),e.category(),
                new BigDecimal(e.delta()),e.reversed()?"Reversed":"Active",e.note(),e.reversalReason(),e.id(),e.refundOf(),e.replaces());
            for(var sheet:book){
                sheet.createFreezePane(0,1);
                for(int c=0;c<sheet.getRow(0).getLastCellNum();c++)sheet.setColumnWidth(c,(c>=6?43:c==0||c==2?24:20)*256);
            }
            book.write(out);return out.toByteArray();
        }
    }
    private static void table(Sheet s,CellStyle header,CellStyle currency,Object... data){
        Row row=s.createRow(s.getPhysicalNumberOfRows());
        for(int j=0;j<data.length;j++){
            var c=row.createCell(j);Object v=data[j];
            if(v instanceof BigDecimal n){c.setCellValue(n.doubleValue());c.setCellStyle(currency);}
            else if(v instanceof Integer n)c.setCellValue(n);
            else c.setCellValue(Objects.toString(v,"")); // Explicit text, including leading '='.
            if(row.getRowNum()==0)c.setCellStyle(header);
        }
    }
    private static String inr(BigDecimal n){
        String s=n.abs().setScale(2).toPlainString();int i=s.length()-6;
        while(i>0){s=s.substring(0,i)+","+s.substring(i);i-=2;}
        return (n.signum()<0?"−":"")+"₹"+s;
    }
    static byte[] pdf(Report r)throws IOException{
        try(var pdf=new PDDocument();var out=new ByteArrayOutputStream()){
            new Print(pdf,r).write();pdf.save(out);return out.toByteArray();
        }
    }
    static final class Print{
        final PDDocument pdf; final Report r; final PDType0Font regular,bold;
        PDPageContentStream pen;float y;
        Print(PDDocument pdf,Report r)throws IOException{
            this.pdf=pdf;this.r=r;
            regular=font("400Regular");bold=font("700Bold");
        }
        PDType0Font font(String name)throws IOException{
            try(var in=Reports.class.getResourceAsStream("/report-fonts/"+name+".ttf")){
                return PDType0Font.load(pdf,Objects.requireNonNull(in));
            }
        }
        void page()throws IOException{
            if(pen!=null)pen.close();
            var page=new PDPage(PDRectangle.A4);pdf.addPage(page);
            pen=new PDPageContentStream(pdf,page);
            box(0,764,596,79,6,76,63);
            text(35,805,"Budget Buddy",16,true,200,true);
            text(35,783,"Account report   /   "+r.period(),11,false,380,true);
            text(415,786,"As of "+r.asOf(),10,false,145,true);
            text(35,24,"INR   ·   Reversed entries, transfers and balance corrections are excluded from savings.",8,false,475,false);
            text(520,24,"Page "+pdf.getNumberOfPages(),8,false,70,false);
            y=734;
        }
        void box(float x,float top,float width,float h,int red,int green,int blue)throws IOException{
            pen.setNonStrokingColor(red/255f,green/255f,blue/255f);pen.addRect(x,top,width,h);pen.fill();
        }
        void text(float x,float base,String content,int size,boolean strong,float width,boolean white)throws IOException{
            var face=strong?bold:regular;
            var s=new StringBuilder();float length=0;
            for(int cp:content.codePoints().toArray()){
                String ch=Character.isISOControl(cp)?" ":Character.toString(cp);
                float w;
                try{w=face.getStringWidth(ch);}catch(IllegalArgumentException ex){ch="?";w=face.getStringWidth(ch);}
                if((length+w)*size/1000>width-9){s.append("…");break;}
                length+=w;s.append(ch);
            }
            if(white)pen.setNonStrokingColor(1f);else pen.setNonStrokingColor(.08f,.22f,.22f);
            pen.beginText();pen.setFont(face,size);pen.newLineAtOffset(x,base);pen.showText(s.toString());pen.endText();
        }
        void section(String title)throws IOException{
            if(y<104)page();text(35,y,title,13,true,530,false);y-=23;
        }
        void line(String[] cells,int[] widths,boolean header)throws IOException{
            if(header)box(32,y-6,531,20,225,243,235);
            int x=37;
            for(int i=0;i<cells.length;i++){text(x,y,cells[i],9,header,widths[i],false);x+=widths[i];}
            y-=20;
        }
        void write()throws IOException{
            page();Summary t=r.totals();
            String[] labels={"Income","Net spending","Savings"};
            BigDecimal[] values={t.income(),t.net(),t.savings()};
            for(int j=0;j<3;j++){
                int x=33+179*j;box(x,y-36,169,57,237,246,243);
                text(x+10,y,labels[j],10,false,145,false);text(x+10,y-22,inr(values[j]),14,true,157,false);
            }
            y-=57;text(36,y,"Gross expenses  "+inr(t.expenses())+"     /     Refunds  "+inr(t.refunds())+"     /     Reversed  "+t.reversed(),10,false,528,false);y-=31;
            section("Monthly totals");
            int[] money={65,115,115,110,120};
            line(new String[]{"Month","Income","Net spend","Refunds","Savings"},money,true);
            for(var month:r.months()){
                var s=month.totals();
                line(new String[]{month.period(),inr(s.income()),inr(s.net()),inr(s.refunds()),inr(s.savings())},money,false);
            }
            y-=8;section("Net spending by category");
            if(t.categories().isEmpty()){text(36,y,"No expenses or refunds recorded.",9,false,520,false);y-=23;}
            for(var e:t.categories().entrySet()){
                if(y<64){page();section("Categories continued");}
                line(new String[]{e.getKey(),inr(e.getValue())},new int[]{285,236},false);
            }
            y-=12;activityTitle();
            if(r.entries().isEmpty())text(36,y,"No entries in this period.",9,false,510,false);
            for(var e:r.entries()){
                if(y<78){page();activityTitle();}
                line(new String[]{e.postedOn().toString(),e.kind(),account(e),e.reversed()?"Reversed":"Active",inr(new BigDecimal(e.delta()))},activityWidths,false);
                text(38,y+6,e.category()+"   ·   "+e.note()+(e.reversed()?"   /   "+e.reversalReason():""),8,false,515,false);
                y-=9;
            }
            pen.close();
        }
        final int[] activityWidths={85,96,126,86,133};
        void activityTitle()throws IOException{
            section("Activity   /   signed change on the first account");
            line(new String[]{"Date","Type","Account","Status","Change"},activityWidths,true);
        }
    }
}
