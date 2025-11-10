// src/components/invoice/ShareCertificate.jsx
import React from 'react';
import { Page, Text, View, Document, StyleSheet } from '@react-pdf/renderer';

const styles = StyleSheet.create({
  page: {
    padding: 50,
    backgroundColor: '#fff',
  },
  title: {
    fontSize: 24,
    textAlign: 'center',
    marginBottom: 30,
    textDecoration: 'underline',
  },
  content: {
    fontSize: 12,
    lineHeight: 1.6,
  },
  section: {
    marginBottom: 15,
  },
  footer: {
    marginTop: 50,
    fontSize: 12,
  },
  signature: {
    marginTop: 70,
    borderTop: '1px solid black',
    paddingTop: 10,
    width: 200,
  },
});

const ShareCertificate = ({ data }) => {
  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <Text style={styles.title}>SHARE CERTIFICATE</Text>
        
        <View style={styles.content}>
          <View style={styles.section}>
            <Text>This is to certify that {data.directorName} is the registered holder of shares in {data.companyName}, registered under number {data.registrationNumber}.</Text>
          </View>
          
          <View style={styles.section}>
            <Text>Address of Company: {data.address}</Text>
            <Text>Share Capital: {data.shareCapital}</Text>
            <Text>Date of Incorporation: {data.dateOfIncorporation}</Text>
          </View>
          
          <View style={styles.section}>
            <Text>The shares represented by this certificate are transferable only on the books of the Company by the holder hereof in person or by duly authorized Attorney upon surrender of this Certificate properly endorsed.</Text>
          </View>
          
          <View style={styles.footer}>
            <Text>In witness whereof, the said Company has caused this Certificate to be signed by its duly authorized officers.</Text>
            
            <View style={styles.signature}>
              <Text>Director's Signature</Text>
            </View>
          </View>
        </View>
      </Page>
    </Document>
  );
};

export default ShareCertificate;