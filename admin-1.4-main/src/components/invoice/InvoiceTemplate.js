// src/components/invoice/InvoiceTemplate.jsx
import React from "react";
import { Page, Text, View, Document, StyleSheet } from "@react-pdf/renderer";
import Logo from "../../assets/logo.png";
import { Image } from "@react-pdf/renderer";
const formatCurrency = (value) => {
  return `€${Number(value).toFixed(2)}`;
};
const styles = StyleSheet.create({
  page: {
    padding: 30,
  },
  header: {
    marginBottom: 20,
  },
  logo: {
    width: 150,
    height: 50,
    marginBottom: 10,
  },
  infoSection: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  companyDetails: {
    fontSize: 9,
    width: "50%",
  },
  invoiceDetails: {
    fontSize: 9,
    width: "50%",
    textAlign: "right",
  },
  title: {
    fontSize: 20,
    fontWeight: "bold",
    textAlign: "right",
    marginBottom: 5,
  },
  section: {
    marginBottom: 10,
    fontSize: 10,
  },
  table: {
    display: "table",
    width: "100%",
    borderStyle: "solid",
    borderWidth: 1,
    borderColor: "#000",
    marginTop: 10,
  },
  tableRow: {
    flexDirection: "row",
  },
  tableCol: {
    width: "25%",
    borderStyle: "solid",
    borderWidth: 1,
    borderColor: "#000",
    padding: 5,
    fontSize: 10,
  },
  tableHeader: {
    backgroundColor: "#f0f0f0",
    fontWeight: "bold",
  },
  textRight: {
    textAlign: "right",
    fontSize: 10,
  },
  totalsTable: {
    display: "table",
    width: "50%",
    marginTop: 10,
    marginLeft: "auto",
  },
  totalsRow: {
    flexDirection: "row",
  },
  totalsLabel: {
    width: "50%", 
    padding: 5,
    fontSize: 10,
    textAlign: "right",
    backgroundColor: "#f0f0f0",
    borderStyle: "solid",
    borderWidth: 1,
    borderColor: "#000",
  },
  totalsValue: {
    width: "50%",
    padding: 5,
    fontSize: 10,
    textAlign: "right",
    borderStyle: "solid",
    borderWidth: 1,
    borderColor: "#000",
  },
  thankYou: {
    textAlign: "center",
    marginTop: 20,
    fontSize: 12,
    fontWeight: "bold",
  },
});

const InvoiceTemplate = ({ data }) => {
  // Make sure to convert quantities to numbers with default values
  const products = data.products.map(product => ({
    ...product,
    quantity: product.quantity ? Number(product.quantity) : 1,
    unitPrice: product.unitPrice ? Number(product.unitPrice) : 0
  }));
  
  const subtotal = products.reduce((sum, product) => sum + (product.quantity * product.unitPrice), 0);
  // Only calculate VAT if includeVAT is true
  const vat = data.includeVAT ? subtotal * 0.21 : 0;
  const totalDue = subtotal + vat;

  // Helper function to format currency in Euros
  const formatEuro = (amount) => `€ ${amount.toFixed(2)}`;

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
        <Image src={Logo} style={styles.logo} />
          <View style={styles.infoSection}>
            <View style={styles.companyDetails}>
              <Text>House of Companies</Text>
              <Text>Stichting House of Companies</Text>
              <Text>KvK: 62871676</Text>
              <Text>Laanzichtweg 60B, 4847 SJ Breda, Netherlands</Text>
            </View>
            <View style={styles.invoiceDetails}>
              <Text style={styles.title}>INVOICE</Text>
              <Text>INVOICE NO.: {data.invoiceNumber}</Text>
              <Text>DATE: {data.date}</Text>
              <Text>Due Date: {data.dueDate}</Text>
            </View>
          </View>
        </View>
        
        <View style={styles.section}>
          <Text>TO:</Text>
          <Text>Name: {data.name}</Text>
          <Text>Company Name: {data.companyName}</Text>
          <Text>Email: {data.email}</Text>
          <Text>Address: {data.address}</Text>
        </View>
        
        <View style={styles.table}>
          <View style={[styles.tableRow, styles.tableHeader]}>
            <Text style={styles.tableCol}>QUANTITY</Text>
            <Text style={styles.tableCol}>DESCRIPTION</Text>
            <Text style={styles.tableCol}>UNIT PRICE</Text>
            <Text style={styles.tableCol}>TOTAL</Text>
          </View>
          {products.map((product, index) => (
            <View style={styles.tableRow} key={index}>
              <Text style={styles.tableCol}>{product.quantity}</Text>
              <Text style={styles.tableCol}>{product.description}</Text>
              <Text style={styles.tableCol}>{formatCurrency(product.unitPrice)}</Text>
              <Text style={styles.tableCol}>{formatCurrency(product.quantity * product.unitPrice)}</Text>
            </View>
          ))}
        </View>
        
        <View style={styles.totalsTable}>
          <View style={styles.totalsRow}>
            <Text style={styles.totalsLabel}>SUBTOTAL</Text>
            <Text style={styles.totalsValue}>{formatCurrency(subtotal)}</Text>
          </View>
          {/* Only show VAT row if includeVAT is true */}
          {data.includeVAT && (
            <View style={styles.totalsRow}>
              <Text style={styles.totalsLabel}>VAT (21%)</Text>
              <Text style={styles.totalsValue}>{formatCurrency(vat)}</Text>
            </View>
          )}
          <View style={styles.totalsRow}>
            <Text style={styles.totalsLabel}>TOTAL DUE</Text>
            <Text style={styles.totalsValue}>{formatCurrency(totalDue)}</Text>
          </View>
        </View>
        
        <View style={styles.section}>
          <Text style={styles.thankYou}>THANK YOU FOR YOUR BUSINESS!</Text>
        </View>
      </Page>
    </Document>
  );
};

export default InvoiceTemplate;
